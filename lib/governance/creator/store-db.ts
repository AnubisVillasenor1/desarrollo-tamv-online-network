import { createHash } from "node:crypto";
import { pool } from "../../db/pool.ts";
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

type CreatorRow = Pick<StoredCreatorRecord, "id" | "phase" | "actor" | "reason" | "hash"> & {
  decision: CreatorGovernanceRecord["decision"] | null;
  evidence_ref: string | null;
  at: Date;
  prev_hash: string;
};

function rowToRecord(row: CreatorRow): StoredCreatorRecord {
  return {
    id: row.id,
    phase: row.phase,
    actor: row.actor,
    ...(row.decision == null ? {} : { decision: row.decision }),
    reason: row.reason,
    ...(row.evidence_ref == null ? {} : { evidenceRef: row.evidence_ref }),
    at: new Date(row.at).toISOString(),
    prevHash: row.prev_hash,
    hash: row.hash,
  };
}

export class PgCreatorGovernanceStore {
  async readAll(): Promise<StoredCreatorRecord[]> {
    const res = await pool.query<CreatorRow>(
      `SELECT id, phase, actor, decision, reason, evidence_ref, at, prev_hash, hash
       FROM public.creator_governance_records ORDER BY at ASC, id ASC`,
    );
    return res.rows.map(rowToRecord);
  }

  async tail(limit = 20): Promise<StoredCreatorRecord[]> {
    const res = await pool.query<CreatorRow>(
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
      const prev = await client.query<{ hash: string; at: Date }>(
        `SELECT hash, at FROM public.creator_governance_records ORDER BY at DESC, id DESC LIMIT 1`,
      );
      // The timestamp must follow lock acquisition order even for simultaneous calls.
      const previous = prev.rows[0];
      at = new Date(Math.max(Date.parse(at), previous ? previous.at.getTime() + 1 : -Infinity)).toISOString();
      const prevHash = prev.rows[0]?.hash ?? "GENESIS";
      const body = {
        id: input.id, phase: input.phase, actor: input.actor, reason: input.reason,
        ...(input.decision === undefined ? {} : { decision: input.decision }),
        ...(input.evidenceRef === undefined ? {} : { evidenceRef: input.evidenceRef }),
        at, prevHash,
      };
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
      // Older API writes included explicitly undefined optional keys in canonical text.
      if (hash !== expected && hash !== sha256(canonical({ ...body, decision: r.decision, evidenceRef: r.evidenceRef }))) {
        return { ok: false, error: `HASH_MISMATCH_AT_${i}` };
      }
      prev = hash;
    }
    return { ok: true, count: recs.length, head: prev };
  }
}
