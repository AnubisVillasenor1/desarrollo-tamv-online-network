import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const MIGRATION_PATTERN = /^\d{4}_[a-z0-9_-]+\.sql$/i;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;

// Immutable historical migrations entered main with these sequence collisions.
// Keep their exact filenames for already-applied database ledgers; all new migrations
// must use a unique sequence. Remove this compatibility exception only after a
// separately planned ledger-baseline migration, never by renaming applied files.
export const LEGACY_SEQUENCE_COLLISIONS = new Map([
  ["0016", new Set(["0016_community_forum_moderation.sql", "0016_orcid_oauth.sql"])],
  ["0017", new Set(["0017_encyclopedia_private_content.sql", "0017_forum_moderation_audit.sql"])],
  ["0031", new Set(["0031_forum_community_features.sql", "0031_isabella_ml_training_consents.sql"])],
]);

function compareNames(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

// Numeric prefixes that were already used by two files before the sequence rule
// was enforced. The files are immutable: the migrator records each one by name and
// SHA-256, so renaming them would make recorded migrations look pending. Any other
// collision must still fail. Changing this list requires a reviewed baseline decision.
export const DOCUMENTED_LEGACY_COLLISIONS = Object.freeze([
  Object.freeze({ sequence: "0016", names: Object.freeze(["0016_community_forum_moderation.sql", "0016_orcid_oauth.sql"]) }),
  Object.freeze({ sequence: "0017", names: Object.freeze(["0017_encyclopedia_private_content.sql", "0017_forum_moderation_audit.sql"]) }),
  Object.freeze({ sequence: "0031", names: Object.freeze(["0031_forum_community_features.sql", "0031_isabella_ml_training_consents.sql"]) }),
]);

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
