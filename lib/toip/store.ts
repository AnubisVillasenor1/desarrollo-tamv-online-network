/**
 * Almacén TOIP: registro append-only con cadena de hashes y árbol de Merkle.
 *
 * `MemoryToipStore` reproduce la semántica del `Store` SQLite de referencia y
 * se usa en pruebas y en desarrollo local sin PostgreSQL. En producción se usa
 * `PostgresToipStore` (mismo esquema lógico, triggers append-only equivalentes).
 */
import { sha256Hex, unb64, keyIdOf } from "./crypto.ts";
import { ToipError } from "./errors.ts";
import { inclusionPath, leafHash, merkleRoot } from "./merkle.ts";
import {
  contentMatches,
  nowToipIso,
  recordHash,
  verifySignature,
  type RecordType,
  type ToipRecord,
} from "./records.ts";

export const TOIP_GENESIS = "0".repeat(64);

export type IssuerStatus = "SELF_REGISTERED" | "ACCREDITED" | "LOG_OPERATOR";

export interface ToipIssuer {
  key_id: string;
  issuer_id: string;
  public_key: string;
  status: IssuerStatus;
  registered_at: string;
}

export interface ToipLogEntry {
  seq: number;
  record: ToipRecord;
  record_hash: string;
  prev_entry_hash: string;
  entry_hash: string;
  content: Buffer | null;
  appended_at: string;
}

export interface ToipReceipt {
  seq: number;
  index: number;
  record_hash: string;
  entry_hash: string;
}

export interface ToipInclusionProof {
  record_id: string;
  leaf_index: number;
  tree_size: number;
  record_hash: string;
  audit_path: string[];
  root_hash: string;
}

export interface ToipIntegrity {
  ok: boolean;
  entries: number;
  problems: string[];
}

export interface ToipCheckpointRow {
  tree_size: number;
  root_hash: string;
  checkpoint: ToipRecord;
  anchored: boolean;
  anchor_receipt: Record<string, unknown> | null;
}

export interface ToipStore {
  readonly kind: "memory" | "postgres";
  putIssuer(issuerId: string, publicB64: string, status?: IssuerStatus): Promise<string>;
  getIssuer(keyId: string): Promise<ToipIssuer | null>;
  setIssuerStatus(keyId: string, status: IssuerStatus): Promise<void>;
  size(): Promise<number>;
  append(record: ToipRecord, content?: Uint8Array | null): Promise<ToipReceipt>;
  get(recordId: string): Promise<ToipLogEntry | null>;
  byContentSha256(sha: string): Promise<ToipLogEntry[]>;
  recordHashes(): Promise<Buffer[]>;
  inclusion(recordId: string): Promise<ToipInclusionProof | null>;
  integrity(): Promise<ToipIntegrity>;
  putCheckpoint?(checkpoint: ToipRecord, anchorReceipt: Record<string, unknown> | null): Promise<void>;
}

export function entryHash(prevEntryHash: string, recordHashHex: string): string {
  return sha256Hex(Buffer.concat([Buffer.from(prevEntryHash, "hex"), Buffer.from(recordHashHex, "hex")]));
}

function cloneRecord<T extends ToipRecord>(record: T): T {
  return JSON.parse(JSON.stringify(record)) as T;
}

export function computeInclusion(
  recordId: string,
  entry: ToipLogEntry,
  recordHashes: readonly Buffer[],
): ToipInclusionProof {
  const leaves = recordHashes.map((hash) => leafHash(hash));
  const index = entry.seq - 1;
  return {
    record_id: recordId,
    leaf_index: index,
    tree_size: leaves.length,
    record_hash: entry.record_hash,
    audit_path: inclusionPath(index, leaves).map((node) => node.toString("hex")),
    root_hash: merkleRoot(leaves).toString("hex"),
  };
}

export class MemoryToipStore implements ToipStore {
  readonly kind = "memory" as const;
  private readonly issuers = new Map<string, ToipIssuer>();
  private readonly entries: ToipLogEntry[] = [];
  private readonly byId = new Map<string, ToipLogEntry>();
  private readonly contentShaById = new Map<string, string>();
  readonly checkpoints: ToipCheckpointRow[] = [];

  async putIssuer(issuerId: string, publicB64: string, status: IssuerStatus = "SELF_REGISTERED"): Promise<string> {
    if (typeof issuerId !== "string" || issuerId.trim().length === 0) {
      throw new ToipError("issuer_id es obligatorio");
    }
    let raw: Buffer;
    try {
      raw = unb64(publicB64);
    } catch {
      throw new ToipError("Clave pública Ed25519 inválida");
    }
    if (raw.length !== 32) throw new ToipError("Clave pública Ed25519 inválida");
    const kid = keyIdOf(raw);
    const existing = this.issuers.get(kid);
    if (existing) {
      if (existing.issuer_id !== issuerId) {
        throw new ToipError("La clave ya está registrada para otro emisor");
      }
      return kid;
    }
    this.issuers.set(kid, {
      key_id: kid,
      issuer_id: issuerId,
      public_key: publicB64,
      status,
      registered_at: nowToipIso(),
    });
    return kid;
  }

  async getIssuer(keyId: string): Promise<ToipIssuer | null> {
    const issuer = this.issuers.get(keyId);
    return issuer ? { ...issuer } : null;
  }

  async setIssuerStatus(keyId: string, status: IssuerStatus): Promise<void> {
    const issuer = this.issuers.get(keyId);
    if (!issuer) throw new ToipError("Emisor desconocido");
    issuer.status = status;
  }

  async size(): Promise<number> {
    return this.entries.length;
  }

  async append(record: ToipRecord, content?: Uint8Array | null): Promise<ToipReceipt> {
    const recordId = String((record.payload as { record_id?: unknown }).record_id ?? "");
    if (!recordId) throw new ToipError("Registro mal formado");
    if (this.byId.has(recordId)) throw new ToipError("record_id duplicado");
    const stored = cloneRecord(record);
    const rh = recordHash(stored);
    const prev = this.entries.length > 0 ? this.entries[this.entries.length - 1].entry_hash : TOIP_GENESIS;
    const eh = entryHash(prev, rh);
    const seq = this.entries.length + 1;
    const contentPayload = (stored.payload as { content?: { sha256?: unknown }; type?: unknown }).content;
    const contentSha =
      (stored.payload as { type?: unknown }).type === "DOCUMENT" && typeof contentPayload?.sha256 === "string"
        ? contentPayload.sha256
        : null;
    const entry: ToipLogEntry = {
      seq,
      record: stored,
      record_hash: rh,
      prev_entry_hash: prev,
      entry_hash: eh,
      content: content === undefined || content === null ? null : Buffer.from(content),
      appended_at: nowToipIso(),
    };
    this.entries.push(entry);
    this.byId.set(recordId, entry);
    if (contentSha) this.contentShaById.set(recordId, contentSha);
    return { seq, index: seq - 1, record_hash: rh, entry_hash: eh };
  }

  async get(recordId: string): Promise<ToipLogEntry | null> {
    const entry = this.byId.get(recordId);
    return entry ? { ...entry, record: cloneRecord(entry.record), content: entry.content ? Buffer.from(entry.content) : null } : null;
  }

  async byContentSha256(sha: string): Promise<ToipLogEntry[]> {
    const matches: ToipLogEntry[] = [];
    for (const entry of this.entries) {
      const recordId = String((entry.record.payload as { record_id?: unknown }).record_id ?? "");
      if (entry.record.payload.type !== "DOCUMENT") continue;
      if (this.contentShaById.get(recordId) !== sha) continue;
      matches.push({
        ...entry,
        record: cloneRecord(entry.record),
        content: entry.content ? Buffer.from(entry.content) : null,
      });
    }
    return matches;
  }

  async recordHashes(): Promise<Buffer[]> {
    return this.entries.map((entry) => Buffer.from(entry.record_hash, "hex"));
  }

  async inclusion(recordId: string): Promise<ToipInclusionProof | null> {
    const entry = this.byId.get(recordId);
    if (!entry) return null;
    return computeInclusion(recordId, entry, await this.recordHashes());
  }

  async integrity(): Promise<ToipIntegrity> {
    const problems: string[] = [];
    let prev = TOIP_GENESIS;
    this.entries.forEach((entry, index) => {
      const expectedSeq = index + 1;
      if (entry.seq !== expectedSeq) problems.push(`seq ${entry.seq}: hueco en la secuencia`);
      if (recordHash(entry.record) !== entry.record_hash) {
        problems.push(`seq ${entry.seq}: record_hash no coincide`);
      }
      if (entry.prev_entry_hash !== prev || entryHash(prev, entry.record_hash) !== entry.entry_hash) {
        problems.push(`seq ${entry.seq}: cadena rota`);
      }
      prev = entry.entry_hash;
      const keyId = String((entry.record.payload as { issuer?: { key_id?: unknown } }).issuer?.key_id ?? "");
      const issuer = this.issuers.get(keyId);
      if (!issuer || !verifySignature(entry.record, unb64(issuer.public_key))) {
        problems.push(`seq ${entry.seq}: firma inválida o emisor desconocido`);
      }
    });
    return { ok: problems.length === 0, entries: this.entries.length, problems };
  }

  async putCheckpoint(checkpoint: ToipRecord, anchorReceipt: Record<string, unknown> | null): Promise<void> {
    const payload = checkpoint.payload as { tree_size: number; root_hash: string };
    if (
      this.checkpoints.some(
        (row) => row.tree_size === payload.tree_size && row.root_hash === payload.root_hash,
      )
    ) {
      return;
    }
    this.checkpoints.push({
      tree_size: payload.tree_size,
      root_hash: payload.root_hash,
      checkpoint: cloneRecord(checkpoint),
      anchored: anchorReceipt !== null,
      anchor_receipt: anchorReceipt,
    });
  }
}

export function hasMatchingContent(entry: ToipLogEntry, content: Uint8Array): boolean {
  return entry.record.payload.type === "DOCUMENT" && contentMatches(entry.record, content);
}

export function recordTypeOf(record: ToipRecord): RecordType {
  const type = (record.payload as { type?: unknown }).type;
  if (type === "DOCUMENT" || type === "CLAIMSET" || type === "EVALUATION") return type;
  throw new ToipError("Tipo de registro desconocido");
}
