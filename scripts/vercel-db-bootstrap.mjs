// One-time, non-destructive schema bootstrap for a brand-new Vercel deployment.
//
// A freshly provisioned Neon database has an empty `public` schema. Every
// public route fails closed (rate limiter 503, forum 503, accounts 503) until
// the migration set is applied. This step runs only during Vercel builds and
// only when the target schema has neither the migration tracker nor any
// application table. Anything else is left untouched so later migrations stay
// a manual, reviewed operation (`pnpm db:migrate` + `pnpm db:migrate:apply`).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function log(message) {
  process.stdout.write(`[vercel-db-bootstrap] ${message}\n`);
}

function firstConnectionString(env) {
  return [
    env.DATABASE_URL_UNPOOLED,
    env.POSTGRES_URL_NON_POOLING,
    env.DATABASE_URL,
  ]
    .find((value) => typeof value === "string" && value.trim().length > 0)
    ?.trim();
}

async function inspectSchema(connectionString) {
  const pool = new pg.Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5_000,
    application_name: "tamv-vercel-db-bootstrap",
  });
  try {
    const tracker = await pool.query(
      "SELECT to_regclass('public.tamv_schema_migrations') IS NOT NULL AS exists",
    );
    const tables = await pool.query(
      "SELECT count(*)::int AS count FROM information_schema.tables " +
        "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' " +
        "AND table_name <> 'tamv_schema_migrations'",
    );
    const names = await pool.query(
      "SELECT table_name FROM information_schema.tables " +
        "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' " +
        "ORDER BY table_name LIMIT 200",
    );
    return {
      trackerExists: tracker.rows[0]?.exists === true,
      tableCount: Number(tables.rows[0]?.count ?? 0),
      tableNames: names.rows.map((row) => row.table_name),
    };
  } finally {
    await pool.end();
  }
}

async function main() {
  if (process.env.VERCEL !== "1") {
    log("Not a Vercel build; skipping.");
    return;
  }

  const connectionString = firstConnectionString(process.env);
  if (!connectionString) {
    log("No database URL configured for this environment; skipping schema bootstrap.");
    return;
  }

  let state;
  try {
    state = await inspectSchema(connectionString);
  } catch (error) {
    // A transient connectivity problem must not fail the whole build; the
    // application still fails closed until the schema exists.
    log(
      "Could not inspect the database schema; skipping bootstrap for this build." +
        (error instanceof Error && error.code ? ` (${error.code})` : ""),
    );
    return;
  }

  const { trackerExists, tableCount, tableNames } = state;
  if (trackerExists || tableCount > 0) {
    log(`Schema already present (tracker=${trackerExists}, tables=${tableCount}); nothing to bootstrap.`);
    log(`Public tables: ${tableNames.join(", ")}`);
    return;
  }

  log("Empty public schema detected; running the canonical bootstrap (plan + digest + advisory lock).");
  const result = spawnSync(process.execPath, [path.join(root, "scripts", "db-bootstrap.mjs")], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: connectionString },
    stdio: "inherit",
    timeout: 600_000,
  });

  if (result.error || result.status !== 0) {
    throw new Error(
      "Schema bootstrap failed; refusing to deploy against an unmigrated database." +
        (result.error ? ` (${result.error.message})` : ""),
    );
  }
  log("Schema bootstrap completed.");
}

main().catch((error) => {
  process.stderr.write(`[vercel-db-bootstrap] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
