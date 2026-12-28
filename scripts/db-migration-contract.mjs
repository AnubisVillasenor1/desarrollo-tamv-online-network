import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const MIGRATION_PATTERN = /^\d{4}_[a-z0-9_-]+\.sql$/i;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const compareNames = (left, right) => left.localeCompare(right, "en");

// Canonical, immutable registry for historical sequence collisions. Keep filenames
// unchanged because applied migration ledgers bind each migration by name and SHA-256.
// The lookup Map below is derived from this registry so the migrator and CI auditor
// cannot silently drift into maintaining two independent lists.
export const DOCUMENTED_LEGACY_COLLISIONS = Object.freeze([
  Object.freeze({ sequence: "0016", names: Object.freeze(["0016_community_forum_moderation.sql", "0016_orcid_oauth.sql"]) }),
  Object.freeze({ sequence: "0017", names: Object.freeze(["0017_encyclopedia_private_content.sql", "0017_forum_moderation_audit.sql"]) }),
  Object.freeze({ sequence: "0031", names: Object.freeze(["0031_forum_community_features.sql", "0031_isabella_ml_training_consents.sql"]) }),
  Object.freeze({ sequence: "0048", names: Object.freeze(["0048_citemesh_native_media_mesh.sql", "0048_notification_preferences_email_outbox.sql"]) }),
  // Existing mainline collision. Keep both filenames immutable; the migration ledger
  // still verifies each file by its full name and SHA-256 before any pending SQL runs.
  Object.freeze({ sequence: "0066", names: Object.freeze(["0066_toip_issuer_key_lifecycle.sql", "0066_toip_provenance_log.sql"]) }),
]);

export const LEGACY_SEQUENCE_COLLISIONS = new Map(
  DOCUMENTED_LEGACY_COLLISIONS.map(({ sequence, names }) => [sequence, new Set(names)]),
);

export function isDocumentedLegacyCollision(sequence, names) {
  const sorted = [...names].sort();
  return DOCUMENTED_LEGACY_COLLISIONS.some(
    (entry) => entry.sequence === sequence && entry.names.length === sorted.length && entry.names.every((name, index) => name === sorted[index]),
  );
}

export function classifyMigrationBaseline({ trackingTableExists, publicTableCount, migrationNames }) {
  if (typeof trackingTableExists !== "boolean") throw new Error("Migration tracker state is required.");
  if (!Number.isInteger(publicTableCount) || publicTableCount < 0) throw new Error("Public table count is invalid.");
  if (!Array.isArray(migrationNames)) throw new Error("Migration filenames are required.");
  if (trackingTableExists) return "tracked";
  if (publicTableCount > 0) return "untracked-existing-schema";
  return migrationNames[0] === "0000_familiar_speedball.sql" ? "bootstrap" : "empty-without-baseline";
}

export async function loadMigrationFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile() && MIGRATION_PATTERN.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareNames);

  if (names.length === 0) {
    throw new Error("No migration files found; refusing to build an empty migration plan.");
  }

  const migrations = [];
  for (const name of names) {
    const sql = await readFile(path.join(directory, name), "utf8");
    migrations.push({
      name,
      sql,
      sha256: createHash("sha256").update(sql).digest("hex"),
    });
  }
  return migrations;
}

/**
 * Produces a deterministic plan digest tied to the database identity, migration
 * file hashes, and the exact applied/pending state. The digest is an operational
 * confirmation token, not a digital signature or an authorization credential.
 */
export function createMigrationPlan({
  migrations,
  appliedRows = [],
  trackingTableExists,
  databaseIdentity,
}) {
  if (!Array.isArray(migrations) || migrations.length === 0) {
    throw new Error("Migration plan must contain at least one migration.");
  }
  if (typeof trackingTableExists !== "boolean") {
    throw new Error("Migration tracking-table state is required.");
  }
  if (!databaseIdentity || typeof databaseIdentity !== "object") {
    throw new Error("Database identity is required to bind the plan to its target.");
  }

  const identity = {
    database: String(databaseIdentity.database ?? ""),
    role: String(databaseIdentity.role ?? ""),
    schema: String(databaseIdentity.schema ?? ""),
    serverAddress: String(databaseIdentity.serverAddress ?? "local"),
    serverPort: databaseIdentity.serverPort == null ? null : Number(databaseIdentity.serverPort),
  };
  if (!identity.database || !identity.role || identity.schema !== "public") {
    throw new Error("Migration plans require a database role and the explicit public schema.");
  }
  if (identity.serverPort !== null && (!Number.isInteger(identity.serverPort) || identity.serverPort < 1 || identity.serverPort > 65535)) {
    throw new Error("Database server port in identity is invalid.");
  }

  const ordered = [...migrations].sort((a, b) => compareNames(a.name, b.name));
  const localByName = new Map();
  const localBySequence = new Map();
  for (const migration of ordered) {
    if (!migration || typeof migration.name !== "string" || !MIGRATION_PATTERN.test(migration.name)) {
      throw new Error("Invalid migration filename in plan.");
    }
    if (!SHA256_PATTERN.test(migration.sha256 ?? "")) {
      throw new Error(`Invalid SHA-256 for migration: ${migration.name}`);
    }
    if (localByName.has(migration.name)) {
      throw new Error(`Duplicate migration filename: ${migration.name}`);
    }
    const sequence = migration.name.slice(0, 4);
    const previousMigration = localBySequence.get(sequence);
    if (previousMigration) {
      const allowed = LEGACY_SEQUENCE_COLLISIONS.get(sequence);
      const isKnownLegacyPair = allowed?.size === 2 && allowed.has(previousMigration) && allowed.has(migration.name);
      if (!isKnownLegacyPair) {
        throw new Error(`Duplicate migration sequence number: ${sequence} (${previousMigration}, ${migration.name})`);
      }
    } else {
      localBySequence.set(sequence, migration.name);
    }
    localByName.set(migration.name, migration);
  }

  if (!trackingTableExists && appliedRows.length > 0) {
    throw new Error("Applied migration records were returned although the tracking table does not exist.");
  }

  const appliedByName = new Map();
  for (const row of appliedRows) {
    if (!row || typeof row.name !== "string" || !SHA256_PATTERN.test(row.sha256 ?? "")) {
      throw new Error("Malformed record in public.tamv_schema_migrations.");
    }
    if (!localByName.has(row.name)) {
      throw new Error(`Database records a migration missing from this checkout: ${row.name}. Restore the immutable migration file before applying changes.`);
    }
    if (appliedByName.has(row.name)) {
      throw new Error(`Duplicate migration record: ${row.name}`);
    }
    const local = localByName.get(row.name);
    if (local.sha256 !== row.sha256) {
      throw new Error(`Applied migration was modified: ${row.name}. Add a new migration instead.`);
    }
    appliedByName.set(row.name, row.sha256);
  }

  const plannedMigrations = ordered.map(({ name, sha256, sql }) => ({
    name,
    sha256,
    sql,
    applied: appliedByName.has(name),
  }));
  const digestMaterial = {
    version: 1,
    databaseIdentity: identity,
    trackingTableExists,
    migrations: plannedMigrations.map(({ name, sha256, applied }) => ({ name, sha256, applied })),
  };
  const digest = createHash("sha256").update(JSON.stringify(digestMaterial)).digest("hex");

  return {
    digest,
    databaseIdentity: identity,
    trackingTableExists,
    migrations: plannedMigrations,
    pending: plannedMigrations.filter((migration) => !migration.applied),
    alreadyApplied: plannedMigrations.filter((migration) => migration.applied),
  };
}

/**
 * Removes top-level transaction-control statements (BEGIN / COMMIT /
 * ROLLBACK / START TRANSACTION / END) from migration SQL before execution.
 *
 * Historical migrations 0035-0048 wrap themselves in `BEGIN; ... COMMIT;`.
 * Executed verbatim inside the migrator's own transaction, the inner COMMIT
 * confirms that transaction early and leaves the tracker INSERT outside it:
 * if the insert fails or the process dies in between, the migration is
 * applied but unregistered and gets replayed on retry. Stripping the
 * wrappers restores migration+tracker atomicity without rewriting history:
 * the file on disk and its SHA-256 in the ledger stay untouched; only the
 * executed text is normalized.
 *
 * plpgsql BEGIN...END inside dollar-quoted bodies, string literals and
 * comments are preserved verbatim.
 *
 * A leading UTF-8 BOM is also removed from the executed text: PostgreSQL
 * rejects it as a syntax error, and historical migrations 0063/0064 carry
 * one. Same rule as the wrappers above — the file on disk and its ledger
 * SHA-256 stay untouched; only the executed text is normalized.
 */
export function stripTransactionControl(sql) {
  if (typeof sql !== "string") throw new Error("Migration SQL must be a string.");
  const bomStripped = sql.startsWith("\uFEFF") ? 1 : 0;
  if (bomStripped) sql = sql.slice(1);
  const controlPattern = /^(?:BEGIN|COMMIT|ROLLBACK|START\s+TRANSACTION|END)(?:\s+(?:TRANSACTION|WORK))?\s*;/iu;
  const dollarOpenPattern = /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/u;
  let out = "";
  let stripped = 0;
  let dollarTag = null;
  let lastSignificant = "";
  let index = 0;
  while (index < sql.length) {
    if (dollarTag) {
      if (sql.startsWith(dollarTag, index)) {
        out += dollarTag;
        index += dollarTag.length;
        dollarTag = null;
        lastSignificant = "$";
      } else {
        out += sql[index];
        index += 1;
      }
      continue;
    }
    const char = sql[index];
    if (char === "-" && sql[index + 1] === "-") {
      const end = sql.indexOf("\n", index);
      const stop = end === -1 ? sql.length : end;
      out += sql.slice(index, stop);
      index = stop;
      continue;
    }
    if (char === "/" && sql[index + 1] === "*") {
      const end = sql.indexOf("*/", index + 2);
      const stop = end === -1 ? sql.length : end + 2;
      out += sql.slice(index, stop);
      index = stop;
      continue;
    }
    if (char === "'") {
      let cursor = index + 1;
      while (cursor < sql.length) {
        if (sql[cursor] === "'") {
          if (sql[cursor + 1] === "'") {
            cursor += 2;
            continue;
          }
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      out += sql.slice(index, cursor);
      index = cursor;
      lastSignificant = "'";
      continue;
    }
    if (char === "$") {
      const match = dollarOpenPattern.exec(sql.slice(index));
      if (match) {
        dollarTag = match[0];
        out += match[0];
        index += match[0].length;
        lastSignificant = "$";
        continue;
      }
    }
    if ((lastSignificant === "" || lastSignificant === ";") && /[A-Za-z]/u.test(char)) {
      const match = controlPattern.exec(sql.slice(index));
      if (match) {
        stripped += 1;
        index += match[0].length;
        lastSignificant = ";";
        continue;
      }
    }
    out += char;
    if (!/\s/u.test(char)) lastSignificant = char;
    index += 1;
  }
  return { sql: out, stripped, bomStripped };
}
