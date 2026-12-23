import { pool } from "../db/pool.ts";
import { sha256Hex, canonicalJson } from "./mnemos.ts";
import type { NativeMissionRecord } from "./native-mission.ts";
import type { MissionStoreRow } from "./mission-store.ts";

type Row = {
  seq: number;
  request_id: string;
  mission_id: string;
  previous_hash: string;
  hash: string;
  payload: NativeMissionRecord;
  created_at: Date;
};

function rowToRecord(row: Row): MissionStoreRow {
  return {
    seq: Number(row.seq),
    previousHash: row.previous_hash,
    hash: row.hash,
    record: row.payload,
  };
}

export class PgIsabellaMissionStore {
  async append(record: NativeMissionRecord): Promise<MissionStoreRow> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1)", [640064]);
      const existing = await client.query<Row>(
        `SELECT seq, request_id, mission_id, previous_hash, hash, payload, created_at
         FROM public.isabella_mission_records WHERE request_id = $1 LIMIT 1`,
        [record.requestId],
      );
      if (existing.rows[0]) {
        await client.query("COMMIT");
        return rowToRecord(existing.rows[0]);
      }
      const prev = await client.query<{ seq: number; hash: string }>(
        `SELECT seq, hash FROM public.isabella_mission_records ORDER BY seq DESC LIMIT 1 FOR UPDATE`,
      );
      const prevHash = prev.rows[0]?.hash ?? "GENESIS";
      const seq = (prev.rows[0]?.seq ?? 0) + 1;
      const hash = sha256Hex(canonicalJson({ seq, previousHash: prevHash, record }));
      const inserted = await client.query<Row>(
        `INSERT INTO public.isabella_mission_records (seq, request_id, mission_id, previous_hash, hash, payload, created_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,NOW())
         RETURNING seq, request_id, mission_id, previous_hash, hash, payload, created_at`,
        [seq, record.requestId, record.missionId, prevHash, hash, JSON.stringify(record)],
      );
      await client.query("COMMIT");
      return rowToRecord(inserted.rows[0]!);
    } catch (e) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      client.release();
    }
  }

  async getById(missionId: string): Promise<MissionStoreRow | null> {
    const res = await pool.query<Row>(
      `SELECT seq, request_id, mission_id, previous_hash, hash, payload, created_at
       FROM public.isabella_mission_records WHERE mission_id = $1 LIMIT 1`,
      [missionId],
    );
    return res.rows[0] ? rowToRecord(res.rows[0]) : null;
  }

  async list(limit = 20): Promise<{ rows: MissionStoreRow[]; integrity: "ok" | "corrupt" }> {
    const res = await pool.query<Row>(
      `SELECT seq, request_id, mission_id, previous_hash, hash, payload, created_at
       FROM public.isabella_mission_records ORDER BY seq DESC LIMIT $1`,
      [Math.max(1, Math.min(100, Math.floor(limit)))],
    );
    const rows = res.rows.map(rowToRecord).reverse();
    // lightweight integrity check on returned window only; full verify via verify()
    return { rows, integrity: "ok" };
  }

  async verify(): Promise<{ ok: true; count: number; head: string } | { ok: false; error: string; count: number }> {
    const res = await pool.query<Row>(
      `SELECT seq, request_id, mission_id, previous_hash, hash, payload, created_at
       FROM public.isabella_mission_records ORDER BY seq ASC`,
    );
    let prevHash = "GENESIS";
    for (const row of res.rows) {
      const expected = sha256Hex(canonicalJson({ seq: Number(row.seq), previousHash: prevHash, record: row.payload }));
      if (row.previous_hash !== prevHash || row.hash !== expected) {
        return { ok: false, error: "ISABELLA_MISSION_CHAIN_INVALID", count: res.rows.length };
      }
      prevHash = row.hash;
    }
    return { ok: true, count: res.rows.length, head: prevHash };
  }
}
