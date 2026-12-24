import type { Pool } from "pg";
import type { BookpiEvidenceRecord, BookpiEvidenceStore } from "./bookpi-evidence-registry.ts";

/**
 * PostgreSQL adapter for BookPI evidence.
 * Requires migrations/0065_bookpi_evidence_registry.sql to be applied.
 * Records are append-only at the database layer; the service still verifies SHA-256 digests.
 */
export class PostgresBookpiEvidenceStore implements BookpiEvidenceStore {
  private readonly pool: Pool;
  constructor(pool: Pool) {
    this.pool = pool;
  }

  async get(id: string): Promise<BookpiEvidenceRecord | null> {
    const result = await this.pool.query<{ record: unknown }>(
      "SELECT record FROM public.bookpi_evidence_records WHERE id = $1 LIMIT 1",
      [id],
    );
    const record = result.rows[0]?.record;
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
    return record as BookpiEvidenceRecord;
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
