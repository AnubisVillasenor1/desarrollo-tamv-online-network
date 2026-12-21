import { createHash } from "node:crypto";
import { pool } from "@/lib/db";
import { validateCreatorRecord, type CreatorGovernanceRecord } from "./contract.ts";

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => JSON.stringify(k) + ":" + canonical(obj[k])).join(",")}}`;
}
function sha256(value: string): string { return createHash("sha256").update(value, "utf8").digest("hex"); }

export interface StoredCreatorRecord extends CreatorGovernanceRecord {
  prevHash: string;
  hash: string;
}

export interface VerifyOk { ok: true; count: number; head: string }
export interface VerifyFail { ok: false; error: string }
export type VerifyResult = VerifyOk | VerifyFail;

function rowToRecord(row: any): StoredCreatorRecord {
  return {
    id: row.id,
    phase: row.phase,
    actor: row.actor,
    decision: row.decision ?? undefined,
    reason: row.reason,
    evidenceRef: row.evidence_ref ?? undefined,
    at: new Date(row.at).toISOString(),
    prevHash: row.prev_hash,
    hash: row.hash,
  };
}

export class PgCreatorGovernanceStore {
  async readAll(): Promise<StoredCreatorRecord[]> {
    const res = await pool.query(
      `SELECT id, phase, actor, decision, reason, evidence_ref, at, prev_hash, hash
       FROM public.creator_governance_records ORDER BY at ASC, id ASC`,
    );
    return res.rows.map(rowToRecord);
  }

  async tail(limit = 20): Promise<StoredCreatorRecord[]> {
    const res = await pool.query(
      `SELECT id, phase, actor, decision, reason, evidence_ref, at, prev_hash, hash
       FROM public.creator_governance_records ORDER BY at DESC, id DESC LIMIT $1`,
      [limit],
    );
    return res.rows.map(rowToRecord);
  }

  async count(): Promise<number> {
    const res = await pool.query(`SELECT COUNT(*)::int AS c FROM public.creator_governance_records`);
    return res.rows[0]?.c ?? 0;
  }

  async append(input: CreatorGovernanceRecord, at = new Date().toISOString()): Promise<StoredCreatorRecord> {
    const v = validateCreatorRecord(input);
    if (!v.ok) throw new Error(v.errors.join(","));
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('creator_governance_records_chain'))");
      const prev = await client.query(
        `SELECT hash FROM public.creator_governance_records ORDER BY at DESC, id DESC LIMIT 1`,
      );
      const prevHash = prev.rows[0]?.hash ?? "GENESIS";
      const body = { ...input, at, prevHash };
      const hash = sha256(canonical(body));
      const record: StoredCreatorRecord = { ...body, hash };
      await client.query(
        `INSERT INTO public.creator_governance_records
          (id, phase, actor, decision, reason, evidence_ref, at, prev_hash, hash)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [record.id, record.phase, record.actor, record.decision ?? null, record.reason, record.evidenceRef ?? null, record.at, record.prevHash, record.hash],
      );
      await client.query("COMMIT");
      return record;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }

  async verify(): Promise<VerifyResult> {
    const recs = await this.readAll();
    let prev = "GENESIS";
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      if (r.prevHash !== prev) return { ok: false, error: `PREV_HASH_MISMATCH_AT_${i}` };
      const { hash, ...body } = r;
      const expected = sha256(canonical(body));
      if (hash !== expected) return { ok: false, error: `HASH_MISMATCH_AT_${i}` };
      prev = hash;
    }
    return { ok: true, count: recs.length, head: prev };
  }
}
