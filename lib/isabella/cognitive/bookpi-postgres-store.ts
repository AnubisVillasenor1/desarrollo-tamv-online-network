import type { Pool } from "pg";
import type { BookpiEvidenceRecord, BookpiEvidenceStore } from "./bookpi-evidence-registry.ts";

/**
 * PostgreSQL adapter for BookPI evidence.
 * Requires migrations/0065_bookpi_evidence_registry.sql to be applied.
 * Records are append-only at the database layer; the service verifies the canonical SHA-256 digest.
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

    // The JSON record and the independently stored database digest must agree.
    // Return an intentionally invalid digest on disagreement so the registry
    // maps the condition to EVIDENCE_DIGEST_MISMATCH rather than accepting either copy.
    const recordDigest = (record as { digest?: unknown }).digest;
    if (
      typeof row.digest !== "string" ||
      typeof recordDigest !== "string" ||
      recordDigest !== row.digest
    ) {
      return { ...(record as Record<string, unknown>), digest: "" } as BookpiEvidenceRecord;
    }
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
