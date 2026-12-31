// Schema bootstrap for a brand-new Vercel deployment.
//
// Two deployment states are handled, both non-destructively:
//
// 1. Empty `public` schema (fresh Neon database): run the canonical bootstrap
//    (`scripts/db-bootstrap.mjs`: plan + digest + advisory lock + bootstrap-only).
// 2. Legacy untracked schema left by an early `drizzle-kit push` (no
//    `tamv_schema_migrations` table): reconcile ONLY when every existing table
//    is provably empty. The obsolete schema is replaced by the canonical
//    migration baseline. If any table holds rows, nothing is changed.
//
// Any schema with the migration tracker, or with an untracked table that holds
// data, is left untouched so later migrations stay a manual, reviewed step
// (`pnpm db:migrate` + `pnpm db:migrate:apply`).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RECONCILE_LOCK = [20261120, 2];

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

function quoteIdentifier(name) {
  return `"${name.replaceAll('"', '""')}"`;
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
      "SELECT table_name FROM information_schema.tables " +
        "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' " +
        "ORDER BY table_name LIMIT 500",
    );
    const tableNames = tables.rows
      .map((row) => row.table_name)
      .filter((name) => name !== "tamv_schema_migrations");

    const nonEmptyTables = [];
    let totalRows = 0;
    for (const name of tableNames) {
      const counted = await pool.query(`SELECT count(*)::bigint AS count FROM public.${quoteIdentifier(name)}`);
      const count = Number(counted.rows[0]?.count ?? 0);
      totalRows += count;
      if (count > 0) {
        const columns = await pool.query(
          "SELECT column_name, data_type, is_nullable FROM information_schema.columns " +
            "WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position",
          [name],
        );
        nonEmptyTables.push({
          name,
          count,
          columns: columns.rows.map(
            (column) => `${column.column_name}:${column.data_type}${column.is_nullable === "NO" ? "!" : ""}`,
          ),
        });
      }
    }

    return {
      trackerExists: tracker.rows[0]?.exists === true,
      tableNames,
      totalRows,
      nonEmptyTables,
    };
  } finally {
    await pool.end();
  }
}

async function resetLegacySchema(connectionString) {
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
    application_name: "tamv-vercel-db-bootstrap-reset",
  });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1, $2)", RECONCILE_LOCK);
    await client.query("BEGIN");
    await client.query("DROP SCHEMA IF EXISTS public CASCADE");
    await client.query("CREATE SCHEMA public");
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1, $2)", RECONCILE_LOCK).catch(() => {});
    await client.end();
  }
}

function runBootstrap(connectionString) {
  return spawnSync(process.execPath, [path.join(root, "scripts", "db-bootstrap.mjs")], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: connectionString },
    stdio: "inherit",
    timeout: 600_000,
  });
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

  if (state.trackerExists) {
    log("Schema is tracked (public.tamv_schema_migrations present); nothing to bootstrap.");
    return;
  }

  if (state.tableNames.length > 0) {
    if (state.totalRows > 0) {
      const detail = state.nonEmptyTables.map((table) => `${table.name}=${table.count}`).join(", ");
      log(
        `Untracked schema contains data (${state.tableNames.length} tables); refusing to change it. ` +
          `Tables with rows: ${detail}. Reconcile manually before deploying.`,
      );
      for (const table of state.nonEmptyTables) {
        log(`Columns ${table.name}(${table.columns.join(", ")})`);
      }
      return;
    }
    log(
      `Legacy untracked schema with ${state.tableNames.length} empty tables; ` +
        `replacing it with the canonical migration baseline: ${state.tableNames.join(", ")}`,
    );
    await resetLegacySchema(connectionString);
  } else {
    log("Empty public schema detected; running the canonical bootstrap (plan + digest + advisory lock).");
  }

  const result = runBootstrap(connectionString);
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
