import type { Pool } from "pg";
import type { BookpiEvidenceRecord, BookpiEvidenceStore } from "./bookpi-evidence-registry.ts";

/**
 * PostgreSQL adapter for BookPI evidence.
 * Requires migrations/0065_bookpi_evidence_registry.sql to be applied.
 * The database digest is read independently so the registry service can detect
 * a corrupted or constraint-bypassed row instead of trusting the JSON payload.
 */
export class PostgresBookpiEvidenceStore implements BookpiEvidenceStore {
  private readonly pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async get(id: string): Promise<BookpiEvidenceRecord | null> {
    const result = await this.pool.query<{ record: unknown; digest: unknown }>(
      "SELECT record, digest FROM public.bookpi_evidence_records WHERE id = $1 LIMIT 1",
      [id],
    );
    const row = result.rows[0];
    const record = row?.record;
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;

    // Never trust the JSON's digest over the independently persisted digest.
    // A malformed/missing column value becomes an invalid digest, causing the
    // service's canonical SHA-256 verification to fail closed.
    const persistedDigest = typeof row.digest === "string" ? row.digest.trim() : "";
    return { ...(record as Record<string, unknown>), digest: persistedDigest } as BookpiEvidenceRecord;
  }

  async putIfAbsent(record: BookpiEvidenceRecord): Promise<"inserted" | "exists"> {
    const result = await this.pool.query(
      `INSERT INTO public.bookpi_evidence_records (id, record, digest)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (id) DO NOTHING`,
      [record.id, JSON.stringify(record), record.digest],
    );
    return result.rowCount === 1 ? "inserted" : "exists";
  }
}
