// Schema baseline reconciliation and bootstrap for a new Vercel deployment.
//
// Deployment states handled:
//
// 1. Empty `public` schema (fresh Neon database): run the canonical bootstrap
//    (`scripts/db-bootstrap.mjs`: plan + digest + advisory lock + bootstrap-only).
// 2. Legacy untracked schema left by an early partial initialization (no
//    `tamv_schema_migrations` table): move the legacy tables into a backup
//    schema, bootstrap the canonical migration baseline, copy the rows that
//    still fit the canonical columns back (by column name), verify row counts,
//    and only then drop the backup schema. If any copy fails, the backup schema
//    is preserved and reported.
// 3. Tracked schema (normal operation): left untouched, so later migrations
//    stay a manual, reviewed step (`pnpm db:migrate` + `pnpm db:migrate.apply`).
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RECONCILE_LOCK = [20261120, 2];
const BACKUP_SCHEMA = "legacy_reconcile";
const RESTORE_ORDER = [
  "admin_bootstrap_state",
  "hcu_domains",
  "hcu_atoms",
  "hcu_hyperedges",
  "research_topics",
  "research_projects",
];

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
  return `"${String(name).replaceAll('"', '""')}"`;
}

async function withClient(connectionString, applicationName, fn) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000, application_name: applicationName });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

async function inspectSchema(connectionString) {
  return withClient(connectionString, "tamv-vercel-db-bootstrap", async (client) => {
    const tracker = await client.query(
      "SELECT to_regclass('public.tamv_schema_migrations') IS NOT NULL AS exists",
    );
    const tables = await client.query(
      "SELECT table_name FROM information_schema.tables " +
        "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' " +
        "ORDER BY table_name LIMIT 500",
    );
    const tableNames = tables.rows
      .map((row) => row.table_name)
      .filter((name) => name !== "tamv_schema_migrations");

    const populatedTables = [];
    for (const name of tableNames) {
      const counted = await client.query(`SELECT count(*)::bigint AS count FROM public.${quoteIdentifier(name)}`);
      const count = Number(counted.rows[0]?.count ?? 0);
      if (count > 0) populatedTables.push({ name, count });
    }

    return { trackerExists: tracker.rows[0]?.exists === true, tableNames, populatedTables };
  });
}

async function moveLegacyTablesToBackup(connectionString) {
  await withClient(connectionString, "tamv-vercel-db-bootstrap-move", async (client) => {
    await client.query("SELECT pg_advisory_lock($1, $2)", RECONCILE_LOCK);
    try {
      await client.query("BEGIN");
      await client.query(`CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(BACKUP_SCHEMA)}`);
      const tables = await client.query(
        "SELECT table_name FROM information_schema.tables " +
          "WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
      );
      for (const { table_name: name } of tables.rows) {
        await client.query(
          `ALTER TABLE public.${quoteIdentifier(name)} SET SCHEMA ${quoteIdentifier(BACKUP_SCHEMA)}`,
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      await client.query("SELECT pg_advisory_unlock($1, $2)", RECONCILE_LOCK).catch(() => {});
    }
  });
}

async function restoreRowsFromBackup(connectionString, expectedTables) {
  const failures = [];
  await withClient(connectionString, "tamv-vercel-db-bootstrap-restore", async (client) => {
    const backupTables = new Set(
      (
        await client.query(
          "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE'",
          [BACKUP_SCHEMA],
        )
      ).rows.map((row) => row.table_name),
    );
    const ordered = [...expectedTables].sort((left, right) => {
      const leftIndex = RESTORE_ORDER.indexOf(left.name);
      const rightIndex = RESTORE_ORDER.indexOf(right.name);
      return (leftIndex === -1 ? RESTORE_ORDER.length : leftIndex) - (rightIndex === -1 ? RESTORE_ORDER.length : rightIndex);
    });

    for (const table of ordered) {
      if (!backupTables.has(table.name)) {
        failures.push(`${table.name}: missing in backup schema`);
        continue;
      }
      try {
        const legacyColumns = (
          await client.query(
            "SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2",
            [BACKUP_SCHEMA, table.name],
          )
        ).rows.map((row) => row.column_name);
        const canonicalColumns = new Set(
          (
            await client.query(
              "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1",
              [table.name],
            )
          ).rows.map((row) => row.column_name),
        );
        const columns = legacyColumns.filter((column) => canonicalColumns.has(column));
        if (columns.length === 0) {
          failures.push(`${table.name}: no canonical columns to copy`);
          continue;
        }
        const columnList = columns.map(quoteIdentifier).join(", ");
        await client.query("BEGIN");
        try {
          await client.query(
            `INSERT INTO public.${quoteIdentifier(table.name)} (${columnList}) ` +
              `SELECT ${columnList} FROM ${quoteIdentifier(BACKUP_SCHEMA)}.${quoteIdentifier(table.name)} ` +
              "ON CONFLICT DO NOTHING",
          );
          const restored = await client.query(
            `SELECT count(*)::bigint AS count FROM public.${quoteIdentifier(table.name)}`,
          );
          const restoredCount = Number(restored.rows[0]?.count ?? 0);
          await client.query("COMMIT");
          log(`Restored ${table.name}: legacy=${table.count}, canonical=${restoredCount}`);
          if (restoredCount < table.count) {
            failures.push(`${table.name}: canonical rows (${restoredCount}) < legacy rows (${table.count})`);
          }
        } catch (error) {
          await client.query("ROLLBACK").catch(() => {});
          failures.push(`${table.name}: ${error instanceof Error ? error.message : "copy failed"}`);
        }
      } catch (error) {
        failures.push(`${table.name}: ${error instanceof Error ? error.message : "copy failed"}`);
      }
    }
  });
  return failures;
}

async function dropBackupSchema(connectionString) {
  await withClient(connectionString, "tamv-vercel-db-bootstrap-cleanup", async (client) => {
    await client.query(`DROP SCHEMA IF EXISTS ${quoteIdentifier(BACKUP_SCHEMA)} CASCADE`);
  });
}

function runBootstrap(connectionString) {
  return spawnSync(process.execPath, [path.join(root, "scripts", "db-bootstrap.mjs")], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: connectionString },
    stdio: "inherit",
    timeout: 600_000,
  });
}

function assertBootstrapSucceeded(result) {
  if (result.error || result.status !== 0) {
    throw new Error(
      "Schema bootstrap failed; refusing to deploy against an unmigrated database." +
        (result.error ? ` (${result.error.message})` : ""),
    );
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

  if (state.trackerExists) {
    log("Schema is tracked (public.tamv_schema_migrations present); nothing to bootstrap.");
    return;
  }

  if (state.tableNames.length === 0) {
    log("Empty public schema detected; running the canonical bootstrap (plan + digest + advisory lock).");
    assertBootstrapSucceeded(runBootstrap(connectionString));
    log("Schema bootstrap completed.");
    return;
  }

  log(
    `Untracked legacy schema detected (${state.tableNames.length} tables, ` +
      `${state.populatedTables.length} with rows). Reconciling against the canonical baseline.`,
  );
  await moveLegacyTablesToBackup(connectionString);
  assertBootstrapSucceeded(runBootstrap(connectionString));

  const failures = await restoreRowsFromBackup(connectionString, state.populatedTables);
  if (failures.length > 0) {
    log(`Reconciliation finished with ${failures.length} issue(s); backup schema "${BACKUP_SCHEMA}" preserved:`);
    for (const failure of failures) log(`- ${failure}`);
    return;
  }
  await dropBackupSchema(connectionString);
  log("Reconciliation completed; legacy backup schema removed.");
}

main().catch((error) => {
  process.stderr.write(`[vercel-db-bootstrap] ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
