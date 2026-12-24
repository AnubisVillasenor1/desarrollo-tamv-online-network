/**
 * Almacén TOIP sobre PostgreSQL (sustituto de SQLite en producción).
 *
 * Requiere `migrations/0066_toip_provenance_log.sql`: mismas tablas lógicas y
 * triggers append-only equivalentes. La cadena de hashes se serializa con un
 * advisory lock transaccional; un hueco o una escritura fuera del protocolo se
 * detecta con `integrity()`.
 */
import type { Pool } from "pg";

import { canonicalJson } from "./canonical.ts";
import { keyIdOf, sha256Hex, unb64 } from "./crypto.ts";
import { ToipError } from "./errors.ts";
import { recordHash, verifySignature, type ToipRecord } from "./records.ts";
import {
  TOIP_GENESIS,
  computeInclusion,
  entryHash,
  type IssuerStatus,
  type ToipCheckpointRow,
  type ToipInclusionProof,
  type ToipIntegrity,
  type ToipIssuer,
  type ToipLogEntry,
  type ToipReceipt,
  type ToipStore,
} from "./store.ts";

const SHA256_HEX = /^[a-f0-9]{64}$/u;
const ISSUER_STATUSES: readonly IssuerStatus[] = ["SELF_REGISTERED", "ACCREDITED", "LOG_OPERATOR"];
const APPEND_LOCK = "toip:log:append";

interface LogRow {
  seq: string | number;
  record_id: string;
  record_json: string;
  record_hash: string;
  prev_entry_hash: string;
  entry_hash: string;
  content: Buffer | null;
  appended_at: Date | string;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function parseRecord(recordJson: string): ToipRecord {
  const parsed = JSON.parse(recordJson) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ToipError("Registro almacenado mal formado");
  }
  return parsed as ToipRecord;
}

export class PostgresToipStore implements ToipStore {
  readonly kind = "postgres" as const;
  private readonly pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async putIssuer(issuerId: string, publicB64: string, status: IssuerStatus = "SELF_REGISTERED"): Promise<string> {
    if (typeof issuerId !== "string" || issuerId.trim().length === 0) {
      throw new ToipError("issuer_id es obligatorio");
    }
    if (!ISSUER_STATUSES.includes(status)) throw new ToipError("Estado de emisor inválido");
    let raw: Buffer;
    try {
      raw = unb64(publicB64);
    } catch {
      throw new ToipError("Clave pública Ed25519 inválida");
    }
    if (raw.length !== 32) throw new ToipError("Clave pública Ed25519 inválida");
    const kid = keyIdOf(raw);

    const existing = await this.pool.query<{ issuer_id: string }>(
      "SELECT issuer_id FROM public.toip_issuers WHERE key_id = $1 LIMIT 1",
      [kid],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].issuer_id !== issuerId) {
        throw new ToipError("La clave ya está registrada para otro emisor");
      }
      return kid;
    }

    await this.pool.query(
      `INSERT INTO public.toip_issuers (key_id, issuer_id, public_key, status, registered_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (key_id) DO NOTHING`,
      [kid, issuerId, publicB64, status],
    );
    const settled = await this.pool.query<{ issuer_id: string }>(
      "SELECT issuer_id FROM public.toip_issuers WHERE key_id = $1 LIMIT 1",
      [kid],
    );
    if (!settled.rows[0] || settled.rows[0].issuer_id !== issuerId) {
      throw new ToipError("La clave ya está registrada para otro emisor");
    }
    return kid;
  }

  async getIssuer(keyId: string): Promise<ToipIssuer | null> {
    const result = await this.pool.query<{
      key_id: string;
      issuer_id: string;
      public_key: string;
      status: IssuerStatus;
      registered_at: Date | string;
    }>(
      "SELECT key_id, issuer_id, public_key, status, registered_at FROM public.toip_issuers WHERE key_id = $1 LIMIT 1",
      [keyId],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      key_id: row.key_id,
      issuer_id: row.issuer_id,
      public_key: row.public_key,
      status: row.status,
      registered_at: iso(row.registered_at),
    };
  }

  async setIssuerStatus(keyId: string, status: IssuerStatus): Promise<void> {
    if (!ISSUER_STATUSES.includes(status)) throw new ToipError("Estado de emisor inválido");
    const result = await this.pool.query(
      "UPDATE public.toip_issuers SET status = $2 WHERE key_id = $1",
      [keyId, status],
    );
    if (result.rowCount !== 1) throw new ToipError("Emisor desconocido");
  }

  async size(): Promise<number> {
    const result = await this.pool.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM public.toip_log");
    return Number(result.rows[0]?.n ?? 0);
  }

  async append(record: ToipRecord, content?: Uint8Array | null): Promise<ToipReceipt> {
    const recordId = String((record.payload as { record_id?: unknown }).record_id ?? "");
    if (!recordId) throw new ToipError("Registro mal formado");
    const rh = recordHash(record);
    const recordJson = canonicalJson(record);
    const recordType = String((record.payload as { type?: unknown }).type ?? "");
    const contentShaRaw = (record.payload as { content?: { sha256?: unknown } }).content?.sha256;
    const contentSha = recordType === "DOCUMENT" && typeof contentShaRaw === "string" ? contentShaRaw : null;

    const client = await this.pool.connect();
    let began = false;
    try {
      await client.query("BEGIN");
      began = true;
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [APPEND_LOCK]);
      const last = await client.query<{ seq: string | number; entry_hash: string }>(
        "SELECT seq, entry_hash FROM public.toip_log ORDER BY seq DESC LIMIT 1",
      );
      const prev = last.rows[0]?.entry_hash ?? TOIP_GENESIS;
      const seq = last.rows[0] ? Number(last.rows[0].seq) + 1 : 1;
      const eh = entryHash(prev, rh);
      await client.query(
        `INSERT INTO public.toip_log
          (seq, record_id, record_hash, prev_entry_hash, entry_hash, rtype, content_sha256, record_json, content, appended_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())`,
        [seq, recordId, rh, prev, eh, recordType, contentSha, recordJson, content ? Buffer.from(content) : null],
      );
      await client.query("COMMIT");
      began = false;
      return { seq, index: seq - 1, record_hash: rh, entry_hash: eh };
    } catch (error) {
      if (began) {
        try {
          await client.query("ROLLBACK");
        } catch {
          /* conservar el error original */
        }
      }
      const code =
        error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
      if (code === "23505") throw new ToipError("record_id duplicado");
      throw error;
    } finally {
      client.release();
    }
  }

  private rowToEntry(row: LogRow): ToipLogEntry {
    return {
      seq: Number(row.seq),
      record: parseRecord(row.record_json),
      record_hash: row.record_hash,
      prev_entry_hash: row.prev_entry_hash,
      entry_hash: row.entry_hash,
      content: row.content ? Buffer.from(row.content) : null,
      appended_at: iso(row.appended_at),
    };
  }

  async get(recordId: string): Promise<ToipLogEntry | null> {
    const result = await this.pool.query<LogRow>(
      `SELECT seq, record_id, record_json, record_hash, prev_entry_hash, entry_hash, content, appended_at
         FROM public.toip_log WHERE record_id = $1 LIMIT 1`,
      [recordId],
    );
    return result.rows[0] ? this.rowToEntry(result.rows[0]) : null;
  }

  async byContentSha256(sha: string): Promise<ToipLogEntry[]> {
    if (!SHA256_HEX.test(sha)) return [];
    const result = await this.pool.query<LogRow>(
      `SELECT seq, record_id, record_json, record_hash, prev_entry_hash, entry_hash, content, appended_at
         FROM public.toip_log
        WHERE content_sha256 = $1 AND rtype = 'DOCUMENT'
        ORDER BY seq`,
      [sha],
    );
    return result.rows.map((row) => this.rowToEntry(row));
  }

  async recordHashes(): Promise<Buffer[]> {
    const result = await this.pool.query<{ record_hash: string }>(
      "SELECT record_hash FROM public.toip_log ORDER BY seq",
    );
    return result.rows.map((row) => Buffer.from(row.record_hash, "hex"));
  }

  async inclusion(recordId: string): Promise<ToipInclusionProof | null> {
    const entry = await this.get(recordId);
    if (!entry) return null;
    return computeInclusion(recordId, entry, await this.recordHashes());
  }

  async integrity(): Promise<ToipIntegrity> {
    const problems: string[] = [];
    const rows = await this.pool.query<LogRow>(
      `SELECT seq, record_id, record_json, record_hash, prev_entry_hash, entry_hash, content, appended_at
         FROM public.toip_log ORDER BY seq`,
    );
    const issuerCache = new Map<string, ToipIssuer | null>();
    let prev = TOIP_GENESIS;
    for (let index = 0; index < rows.rows.length; index += 1) {
      const row = rows.rows[index];
      const seq = Number(row.seq);
      const expectedSeq = index + 1;
      let record: ToipRecord | null = null;
      try {
        record = parseRecord(row.record_json);
      } catch {
        problems.push(`seq ${seq}: record_json ilegible`);
      }
      if (seq !== expectedSeq) problems.push(`seq ${seq}: hueco en la secuencia`);
      if (!record) {
        prev = row.entry_hash;
        continue;
      }
      if (recordHash(record) !== row.record_hash) {
        problems.push(`seq ${seq}: record_hash no coincide`);
      }
      if (row.prev_entry_hash !== prev || entryHash(prev, row.record_hash) !== row.entry_hash) {
        problems.push(`seq ${seq}: cadena rota`);
      }
      prev = row.entry_hash;
      const keyId = String((record.payload as { issuer?: { key_id?: unknown } }).issuer?.key_id ?? "");
      let issuer = issuerCache.get(keyId);
      if (issuer === undefined) {
        issuer = await this.getIssuer(keyId);
        issuerCache.set(keyId, issuer);
      }
      if (!issuer || !verifySignature(record, unb64(issuer.public_key))) {
        problems.push(`seq ${seq}: firma inválida o emisor desconocido`);
      }
    }
    return { ok: problems.length === 0, entries: rows.rows.length, problems };
  }

  async putCheckpoint(checkpoint: ToipRecord, anchorReceipt: Record<string, unknown> | null): Promise<void> {
    const payload = checkpoint.payload as { tree_size: number; root_hash: string };
    await this.pool.query(
      `INSERT INTO public.toip_checkpoints (tree_size, root_hash, checkpoint_json, anchored, anchor_receipt, created_at)
       VALUES ($1, $2, $3::jsonb, $4, $5::jsonb, now())
       ON CONFLICT (tree_size, root_hash) DO NOTHING`,
      [
        payload.tree_size,
        payload.root_hash,
        canonicalJson(checkpoint),
        anchorReceipt !== null,
        anchorReceipt === null ? null : canonicalJson(anchorReceipt),
      ],
    );
  }

  async listCheckpoints(limit = 20): Promise<ToipCheckpointRow[]> {
    const result = await this.pool.query<{
      tree_size: string | number;
      root_hash: string;
      checkpoint_json: unknown;
      anchored: boolean;
      anchor_receipt: unknown;
    }>(
      `SELECT tree_size, root_hash, checkpoint_json, anchored, anchor_receipt
         FROM public.toip_checkpoints ORDER BY created_at DESC LIMIT $1`,
      [Math.min(Math.max(limit, 1), 100)],
    );
    return result.rows.map((row) => ({
      tree_size: Number(row.tree_size),
      root_hash: row.root_hash,
      checkpoint: row.checkpoint_json as ToipRecord,
      anchored: row.anchored,
      anchor_receipt: (row.anchor_receipt as Record<string, unknown> | null) ?? null,
    }));
  }
}

/** Helper para verificar firmas contra el catálogo de emisores en la ruta de integridad. */
export async function issuerForRecord(store: ToipStore, record: ToipRecord): Promise<ToipIssuer | null> {
  const keyId = String((record.payload as { issuer?: { key_id?: unknown } }).issuer?.key_id ?? "");
  return store.getIssuer(keyId);
}

export function verifyStoredRecordSignature(record: ToipRecord, issuer: ToipIssuer | null): boolean {
  if (!issuer) return false;
  try {
    return verifySignature(record, unb64(issuer.public_key)) && sha256Hex(unb64(issuer.public_key)).slice(0, 32) === issuer.key_id;
  } catch {
    return false;
  }
}
