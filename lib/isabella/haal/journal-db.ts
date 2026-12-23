import { pool } from "../../db/pool.ts";
import { canonical, sha256, type HAALJournalEntry } from "./core.ts";
import fs from "node:fs";
import path from "node:path";

type Row = { seq: number; previous_hash: string; digest: string; event: Record<string, unknown>; created_at: Date };

function rowToEntry(row: Row): HAALJournalEntry {
  return {
    sequence: Number(row.seq),
    previous: row.previous_hash,
    event: row.event,
    timestamp: new Date(row.created_at).toISOString(),
    digest: row.digest,
  };
}

export class PgHaalJournal {
  async readAll(): Promise<HAALJournalEntry[]> {
    const res = await pool.query<Row>(
      `SELECT seq, previous_hash, digest, event, created_at FROM public.haal_journal_entries ORDER BY seq ASC`,
    );
    return res.rows.map(rowToEntry);
  }

  async tail(limit = 100): Promise<HAALJournalEntry[]> {
    const res = await pool.query<Row>(
      `SELECT seq, previous_hash, digest, event, created_at FROM public.haal_journal_entries ORDER BY seq DESC LIMIT $1`,
      [limit],
    );
    return res.rows.map(rowToEntry).reverse();
  }

  async append(event: Record<string, unknown>): Promise<string> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1)", [630063]);
      const prev = await client.query<{ seq: number; digest: string }>(
        `SELECT seq, digest FROM public.haal_journal_entries ORDER BY seq DESC LIMIT 1 FOR UPDATE`,
      );
      const previous = prev.rows[0]?.digest ?? "0".repeat(64);
      const sequence = (prev.rows[0]?.seq ?? 0) + 1;
      const base = { sequence, previous, event, timestamp: new Date().toISOString() };
      const digest = sha256(canonical(base));
      await client.query(
        `INSERT INTO public.haal_journal_entries (seq, previous_hash, digest, event, created_at)
         VALUES ($1,$2,$3,$4::jsonb,$5::timestamptz)`,
        [sequence, previous, digest, JSON.stringify(event), base.timestamp],
      );
      await client.query("COMMIT");
      return digest;
    } catch (e) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw e;
    } finally {
      client.release();
    }
  }

  async verify(): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
    const items = await this.readAll();
    let previous = "0".repeat(64);
    for (const item of items) {
      const { digest, ...rest } = item;
      if (rest.previous !== previous || sha256(canonical(rest)) !== digest) return { ok: false, error: "HAAL_JOURNAL_CORRUPT" };
      previous = digest;
    }
    return { ok: true, count: items.length };
  }
}

export async function syncHaalJournalFileToDb(filePath: string): Promise<{ inserted: number; total: number; lastDigest: string | null }> {
  const resolved = path.resolve(/* turbopackIgnore: true */ filePath);
  if (!fs.existsSync(/* turbopackIgnore: true */ resolved)) return { inserted: 0, total: 0, lastDigest: null };
  const raw = fs.readFileSync(/* turbopackIgnore: true */ resolved, "utf8");
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  const rows = lines.map((l) => JSON.parse(l) as HAALJournalEntry);
  const db = new PgHaalJournal();
  const existing = await db.readAll();
  const existingDigests = new Set(existing.map((r) => r.digest));
  let inserted = 0;
  for (const row of rows) {
    if (existingDigests.has(row.digest)) continue;
    // insert preserving sequence order by appending; DB will assign its own sequence if we used append(),
    // but we want to preserve original event/digest chain reference as metadata. Use append(event+meta).
    await db.append({ ...row.event, _source: "file-sync", _sourceDigest: row.digest, _sourceSequence: row.sequence, _sourcePrevious: row.previous, _sourceTimestamp: row.timestamp });
    inserted++;
  }
  const all = await db.readAll();
  return { inserted, total: all.length, lastDigest: all.at(-1)?.digest ?? null };
}

