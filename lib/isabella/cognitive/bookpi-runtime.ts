import { BookpiEvidenceRegistry } from "./bookpi-evidence-registry.ts";
import { PostgresBookpiEvidenceStore } from "./bookpi-postgres-store.ts";

/**
 * Lazily wire the durable BookPI store only when a PostgreSQL URL is configured.
 * Importing the API module in tests/builds must not open a connection.
 */
export async function getBookpiEvidenceRegistry(
  env: Readonly<Record<string, string | undefined>> = process.env,
): Promise<BookpiEvidenceRegistry | null> {
  const configuredUrl = [
    env.DATABASE_URL,
    env.POSTGRES_URL,
    env.POSTGRES_PRISMA_URL,
    env.POSTGRES_URL_NON_POOLING,
    env.SUPABASE_DB_URL,
  ].find((value) => typeof value === "string" && value.trim().length > 0);
  const processConfiguredUrl = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.SUPABASE_DB_URL,
  ].find((value) => typeof value === "string" && value.trim().length > 0)?.trim();
  if (!configuredUrl || !processConfiguredUrl || configuredUrl.trim() !== processConfiguredUrl) return null;

  // Use the project's canonical pool configuration; import only on first use.
  const { pool } = await import("../../db/pool.ts");
  return new BookpiEvidenceRegistry(new PostgresBookpiEvidenceStore(pool));
}
