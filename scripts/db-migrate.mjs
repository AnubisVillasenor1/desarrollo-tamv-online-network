import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { classifyMigrationBaseline, createMigrationPlan, loadMigrationFiles, stripTransactionControl } from "./db-migration-contract.mjs";

const { Pool } = pg;
const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const defaultMigrationsDirectory = path.join(scriptDirectory, "..", "migrations");
const defaultPreflightScriptPath = path.join(scriptDirectory, "db-preflight.mjs");

function createConsoleLogger() {
  return {
    log: (line) => console.log(line),
    error: (line) => console.error(line),
    warn: (line) => console.warn(line),
  };
}

function runPreflight(preflightScriptPath, databaseUrl, logger) {
  const preflight = spawnSync(process.execPath, [preflightScriptPath, "--strict"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 4 * 1024 * 1024,
  });
  for (const line of String(preflight.stdout ?? "").split(/\r?\n/u).filter(Boolean)) logger.log(line);
  for (const line of String(preflight.stderr ?? "").split(/\r?\n/u).filter(Boolean)) logger.error(line);
  return preflight;
}

/**
 * Ejecuta el plan (y opcionalmente la aplicación) canónico de migraciones.
 *
 * Lo usan tanto el CLI (`scripts/db-migrate.mjs`) como la ruta operativa
 * protegida (`app/api/admin/db-migrations/route.ts`). No imprime credenciales ni
 * SQL: solo nombres, hashes y estado del ledger.
 */
export async function runDatabaseMigrations({
  databaseUrl,
  apply = false,
  bootstrapOnly = false,
  expectedDigest,
  migrationsDirectory = defaultMigrationsDirectory,
  preflightScriptPath = defaultPreflightScriptPath,
  logger = createConsoleLogger(),
} = {}) {
  if (bootstrapOnly && !apply) {
    throw new Error("--bootstrap-only requires --apply. No migration was applied.");
  }
  if (apply && !/^[a-f0-9]{64}$/.test(expectedDigest ?? "")) {
    throw new Error("Migration blocked: --apply requires the exact 64-character digest printed by a fresh plan. Run pnpm db:migrate first. No migration was applied.");
  }
  if (!apply && expectedDigest) {
    throw new Error("--plan-digest is only accepted together with --apply.");
  }
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required. No connection or migration was attempted.");
  }

  const migrations = await loadMigrationFiles(migrationsDirectory);
  const pool = new Pool({
    connectionString: databaseUrl,
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 5_000,
    application_name: apply ? "tamv-db-migrate" : "tamv-db-migration-plan",
  });
  let client;
  let lockAcquired = false;

  try {
    client = await pool.connect();

    if (apply) {
      const lock = await client.query("SELECT pg_try_advisory_lock(20261120, 1) AS acquired");
      lockAcquired = lock.rows[0]?.acquired === true;
      if (!lockAcquired) {
        throw new Error("Another migration runner holds the advisory lock. Retry after it finishes.");
      }
    } else {
      // Planning is a read-only operation; it must never create the tracker table.
      await client.query("SET default_transaction_read_only = on");
    }

    await client.query("SET search_path TO public");
    await client.query("SET statement_timeout = '30000ms'");
    await client.query("SET lock_timeout = '10000ms'");

    const identityResult = await client.query(
      "SELECT current_database() AS database_name, current_user AS role_name, " +
      "current_schema() AS schema_name, inet_server_addr()::text AS server_address, " +
      "inet_server_port() AS server_port"
    );
    const identityRow = identityResult.rows[0];
    const databaseIdentity = {
      database: identityRow.database_name,
      role: identityRow.role_name,
      schema: identityRow.schema_name,
      serverAddress: identityRow.server_address ?? "local",
      serverPort: identityRow.server_port == null ? null : Number(identityRow.server_port),
    };
    if (databaseIdentity.schema !== "public") {
      throw new Error("Database target is not resolving the explicit public schema; refusing to continue.");
    }

    const trackerState = await client.query(
      "SELECT to_regclass('public.tamv_schema_migrations') IS NOT NULL AS exists"
    );
    const trackingTableExists = trackerState.rows[0]?.exists === true;
    const appliedRows = trackingTableExists
      ? (await client.query("SELECT name, sha256 FROM public.tamv_schema_migrations ORDER BY name")).rows
      : [];

    const plan = createMigrationPlan({
      migrations,
      appliedRows,
      trackingTableExists,
      databaseIdentity,
    });

    logger.log("Target: database=" + databaseIdentity.database +
      " role=" + databaseIdentity.role + " schema=public");
    logger.log("Migration tracker: " + (trackingTableExists ? "present" : "absent"));
    logger.log("Migrations: " + plan.alreadyApplied.length +
      " already applied; " + plan.pending.length + " pending");
    for (const migration of plan.migrations) {
      logger.log((migration.applied ? "APPLIED " : "PENDING ") + migration.name +
        " sha256=" + migration.sha256);
    }
    logger.log("Plan digest: " + plan.digest);

    const publicSummary = {
      target: databaseIdentity,
      trackingTableExists,
      total: plan.migrations.length,
      appliedCount: plan.alreadyApplied.length,
      pendingCount: plan.pending.length,
      planDigest: plan.digest,
      migrations: plan.migrations.map(({ name, sha256, applied }) => ({ name, sha256, applied })),
    };

    if (!apply) {
      logger.log("PLAN ONLY: no schema or application data was changed.");
      return { ...publicSummary, mode: "plan", applied: [], baselineMode: null, verification: null };
    }

    if (expectedDigest !== plan.digest) {
      throw new Error("The supplied plan digest does not match the current database target, migration files, or applied state. Re-plan and review before applying.");
    }

    const publicTables = await client.query(
      "SELECT count(*)::int AS count FROM information_schema.tables " +
      "WHERE table_schema = 'public' AND table_type = 'BASE TABLE' " +
      "AND table_name <> 'tamv_schema_migrations'"
    );
    const baselineMode = classifyMigrationBaseline({
      trackingTableExists,
      publicTableCount: Number(publicTables.rows[0]?.count ?? 0),
      migrationNames: plan.migrations.map(({ name }) => name),
    });
    if (bootstrapOnly && baselineMode !== "bootstrap") {
      throw new Error("Bootstrap-only mode requires an empty public schema with no migration tracker and the immutable 0000 bootstrap migration. No migration was applied.");
    }
    if (baselineMode === "untracked-existing-schema") {
      throw new Error("Application tables exist but public.tamv_schema_migrations is absent. Refusing to replay historical migrations; perform an approved baseline reconciliation first.");
    }
    if (baselineMode === "empty-without-baseline") {
      throw new Error("The public schema is empty and no 0000_familiar_speedball.sql bootstrap migration is present. No migration was applied.");
    }

    if (baselineMode !== "bootstrap") {
      const preflight = runPreflight(preflightScriptPath, databaseUrl, logger);
      if (preflight.error || preflight.status !== 0) {
        throw new Error("Migration blocked: strict database preflight did not pass. No migration was applied.");
      }
    }

    if (plan.pending.length === 0) {
      logger.log("No pending migrations. Database schema was not changed.");
      return {
        ...publicSummary,
        mode: "apply",
        baselineMode,
        applied: [],
        verification: { appliedCount: plan.alreadyApplied.length, pendingCount: 0 },
      };
    }

    const appliedNow = [];
    for (const migration of plan.pending) {
      logger.log("Applying: " + migration.name);
      await client.query("BEGIN");
      try {
        if (baselineMode === "bootstrap" && migration.name === "0000_familiar_speedball.sql") {
          await client.query(
            "CREATE TABLE public.tamv_schema_migrations (" +
            "name text PRIMARY KEY, " +
            "sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'), " +
            "applied_at timestamptz NOT NULL DEFAULT now())"
          );
        }
        const executable = stripTransactionControl(migration.sql);
        if (executable.stripped > 0) {
          logger.log(
            "Note: " + migration.name + " declares " + executable.stripped +
            " transaction-control statement(s); executing inside the migrator transaction so migration and tracker stay atomic."
          );
        }
        if (executable.bomStripped > 0) {
          logger.log(
            "Note: " + migration.name + " starts with a UTF-8 BOM; executing without it " +
            "while the file and its ledger SHA-256 stay untouched."
          );
        }
        await client.query(executable.sql);
        await client.query(
          "INSERT INTO public.tamv_schema_migrations (name, sha256) VALUES ($1, $2)",
          [migration.name, migration.sha256]
        );
        await client.query("COMMIT");
        appliedNow.push(migration.name);
        logger.log("Applied: " + migration.name);
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Preserve the migration error if rollback itself fails.
        }
        throw new Error(
          "Migration " + migration.name + " failed and its transaction was rolled back: " +
          (error instanceof Error ? error.message : "unknown SQL error")
        );
      }
    }

    const verification = await client.query(
      "SELECT name, sha256 FROM public.tamv_schema_migrations ORDER BY name"
    );
    const verifiedPlan = createMigrationPlan({
      migrations,
      appliedRows: verification.rows,
      trackingTableExists: true,
      databaseIdentity,
    });
    if (verifiedPlan.pending.length > 0) {
      throw new Error("Post-apply verification found migrations still pending.");
    }
    if (baselineMode === "bootstrap") {
      const bootstrapPreflight = runPreflight(preflightScriptPath, databaseUrl, logger);
      if (bootstrapPreflight.error || bootstrapPreflight.status !== 0) {
        throw new Error("Bootstrap migrations were recorded, but strict post-apply preflight failed. Preserve the schema and migration ledger; reconcile with a new forward migration.");
      }
    }
    logger.log("Migration verification passed for " + verifiedPlan.alreadyApplied.length + " migration(s).");
    return {
      ...publicSummary,
      trackingTableExists: true,
      appliedCount: verifiedPlan.alreadyApplied.length,
      pendingCount: verifiedPlan.pending.length,
      mode: "apply",
      baselineMode,
      applied: appliedNow,
      verification: {
        appliedCount: verifiedPlan.alreadyApplied.length,
        pendingCount: verifiedPlan.pending.length,
        planDigest: verifiedPlan.digest,
      },
    };
  } finally {
    if (client && lockAcquired) {
      try {
        await client.query("SELECT pg_advisory_unlock(20261120, 1)");
      } catch {
        // Closing the connection also releases the advisory lock.
      }
    }
    client?.release();
    await pool.end();
  }
}

export async function runMigrationCli(argv = process.argv.slice(2), env = process.env) {
  const apply = argv.includes("--apply");
  const bootstrapOnly = argv.includes("--bootstrap-only");
  let expectedDigest;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--apply" || arg === "--bootstrap-only") continue;
    if (arg === "--plan-digest") {
      expectedDigest = argv[index + 1];
      index += 1;
      continue;
    }
    if (arg.startsWith("--plan-digest=")) {
      expectedDigest = arg.slice("--plan-digest=".length);
      continue;
    }
    console.error("Unknown argument: " + arg);
    process.exitCode = 2;
    return;
  }

  if (bootstrapOnly && !apply) {
    console.error("--bootstrap-only requires --apply. No migration was applied.");
    process.exitCode = 2;
    return;
  }
  if (apply && !/^[a-f0-9]{64}$/.test(expectedDigest ?? "")) {
    console.error("Migration blocked: --apply requires the exact 64-character digest printed by a fresh plan.");
    console.error("Run pnpm db:migrate first. No migration was applied.");
    process.exitCode = 2;
    return;
  }
  if (!apply && expectedDigest) {
    console.error("--plan-digest is only accepted together with --apply.");
    process.exitCode = 2;
    return;
  }
  if (!env.DATABASE_URL) {
    console.error("DATABASE_URL is required. No connection or migration was attempted.");
    process.exitCode = 1;
    return;
  }

  try {
    await runDatabaseMigrations({
      databaseUrl: env.DATABASE_URL,
      apply,
      bootstrapOnly,
      expectedDigest,
    });
  } catch (error) {
    process.exitCode = 1;
    console.error("Database migration operation failed. Review the reported state before retrying.");
    console.error(error instanceof Error ? error.message : "Unknown database error");
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  runMigrationCli().catch((error) => {
    console.error("Database migration operation failed before planning could complete.");
    console.error(error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  });
}
