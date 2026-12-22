import { pool } from "../db/pool.ts";
import { buildNode, verifyChain, sealNode, type EvidenceNodeInput, type EvidenceNodeRecord } from "./graph.ts";
import { getIntegrityKeyId, getIntegrityPrivateKeyPem } from "../security/integrity-env.ts";

type EvidenceRow = Pick<EvidenceNodeRecord, "id" | "kind" | "ref" | "title" | "status" | "hash"> & {
  actor: string | null;
  metadata: Record<string, unknown> | null;
  at: Date;
  prev_hash: string;
  integrity_alg: "sha256+ed25519:v1" | null;
  integrity_digest: string | null;
  integrity_signature: string | null;
  integrity_key_id: string | null;
  integrity_signed_at: Date | null;
};

function rowToRecord(row: EvidenceRow): EvidenceNodeRecord {
  if (row.integrity_alg && !row.integrity_digest) throw new Error("INVALID_INTEGRITY_DIGEST");
  return {
    id: row.id,
    kind: row.kind,
    ref: row.ref,
    title: row.title,
    status: row.status,
    actor: row.actor ?? undefined,
    metadata: row.metadata ?? undefined,
    at: new Date(row.at).toISOString(),
    prevHash: row.prev_hash,
    hash: row.hash,
    integrity: row.integrity_alg && row.integrity_digest ? {
      alg: row.integrity_alg,
      digest: row.integrity_digest,
      signature: row.integrity_signature ?? null,
      keyId: row.integrity_key_id ?? null,
      signedAt: row.integrity_signed_at ? new Date(row.integrity_signed_at).toISOString() : new Date(row.at).toISOString(),
    } : undefined,
  };
}

export class PgEvidenceGraphStore {
  async readAll(limit = 5000): Promise<EvidenceNodeRecord[]> {
    const res = await pool.query<EvidenceRow>(
      `SELECT id, kind, ref, title, status, actor, metadata, at, prev_hash, hash,
              integrity_alg, integrity_digest, integrity_signature, integrity_key_id, integrity_signed_at
         FROM public.bookpi_evidence_nodes
         ORDER BY at ASC, id ASC
         LIMIT $1`,
      [limit],
    );
    return res.rows.map(rowToRecord);
  }

  async append(input: EvidenceNodeInput, at = new Date().toISOString()): Promise<EvidenceNodeRecord> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Serialize appends to preserve hash-chain integrity.
      await client.query("SELECT pg_advisory_xact_lock(hashtext('bookpi_evidence_nodes_chain'))");
      const prev = await client.query<{ hash: string; at: Date }>(
        `SELECT hash, at FROM public.bookpi_evidence_nodes ORDER BY at DESC, id DESC LIMIT 1`,
      );
      // The timestamp must follow lock acquisition order even for simultaneous calls.
      const previous = prev.rows[0];
      at = new Date(Math.max(Date.parse(at), previous ? previous.at.getTime() + 1 : -Infinity)).toISOString();
      const prevHash = prev.rows[0]?.hash ?? "GENESIS";
      const base = buildNode(input, prevHash, at);
      const priv = getIntegrityPrivateKeyPem();
      const record = priv ? sealNode(base, { privateKeyPem: priv, keyId: getIntegrityKeyId(), signedAt: at }) : base;
      await client.query(
        `INSERT INTO public.bookpi_evidence_nodes
          (id, kind, ref, title, status, actor, metadata, at, prev_hash, hash, integrity_alg, integrity_digest, integrity_signature, integrity_key_id, integrity_signed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          record.id, record.kind, record.ref, record.title, record.status, record.actor ?? null,
          record.metadata ?? null, record.at, record.prevHash, record.hash,
          record.integrity?.alg ?? null, record.integrity?.digest ?? null, record.integrity?.signature ?? null,
          record.integrity?.keyId ?? null, record.integrity?.signedAt ?? null,
        ],
      );
      await client.query("COMMIT");
      return record;
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch { /* ignore */ }
      throw err;
    } finally {
      client.release();
    }
  }

  async verify(limit = 5000): Promise<{ ok: true; count: number; head: string } | { ok: false; error: string }> {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5000) throw new Error("INVALID_VERIFY_LIMIT");
    const records = await this.readAll(limit + 1);
    if (records.length > limit) return { ok: false, error: "EVIDENCE_VERIFICATION_LIMIT_EXCEEDED" };
    return verifyChain(records);
  }
}
