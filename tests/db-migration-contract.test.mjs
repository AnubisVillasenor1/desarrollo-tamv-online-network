import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { auditRepositoryGaps } from "../scripts/audit-repository-gaps.mjs";
import { classifyMigrationBaseline, createMigrationPlan, DOCUMENTED_LEGACY_COLLISIONS, LEGACY_SEQUENCE_COLLISIONS, loadMigrationFiles } from "../scripts/db-migration-contract.mjs";

const identity = {
  database: "tamv_test",
  role: "tamv_migrator",
  schema: "public",
  serverAddress: "127.0.0.1",
  serverPort: 5432,
};
const migrations = [
  { name: "0002_public_indexes.sql", sha256: "b".repeat(64), sql: "SELECT 2;" },
  { name: "0001_integrity_indexes.sql", sha256: "a".repeat(64), sql: "SELECT 1;" },
];

test("migration collision lookup is derived from the canonical registry", () => {
  for (const { sequence, names } of DOCUMENTED_LEGACY_COLLISIONS) {
    assert.deepEqual([...LEGACY_SEQUENCE_COLLISIONS.get(sequence)].sort(), [...names].sort());
  }
  assert.equal(LEGACY_SEQUENCE_COLLISIONS.size, DOCUMENTED_LEGACY_COLLISIONS.length);
});

test("migration plans sort files, mark applied state, and remain deterministic", () => {
  const first = createMigrationPlan({
    migrations,
    appliedRows: [{ name: "0001_integrity_indexes.sql", sha256: "a".repeat(64) }],
    trackingTableExists: true,
    databaseIdentity: identity,
  });
  const second = createMigrationPlan({
    migrations: [...migrations].reverse(),
    appliedRows: [{ name: "0001_integrity_indexes.sql", sha256: "a".repeat(64) }],
    trackingTableExists: true,
    databaseIdentity: identity,
  });

  assert.equal(first.digest, second.digest);
  assert.match(first.digest, /^[a-f0-9]{64}$/);
  assert.deepEqual(first.migrations.map(({ name, applied }) => [name, applied]), [
    ["0001_integrity_indexes.sql", true],
    ["0002_public_indexes.sql", false],
  ]);
  assert.deepEqual(first.pending.map(({ name }) => name), ["0002_public_indexes.sql"]);
  assert.deepEqual(first.alreadyApplied.map(({ name }) => name), ["0001_integrity_indexes.sql"]);
});

test("plan digest is bound to the database identity and applied/pending state", () => {
  const base = createMigrationPlan({
    migrations,
    appliedRows: [],
    trackingTableExists: true,
    databaseIdentity: identity,
  });
  const differentDatabase = createMigrationPlan({
    migrations,
    appliedRows: [],
    trackingTableExists: true,
    databaseIdentity: { ...identity, database: "another_database" },
  });
  const differentServer = createMigrationPlan({
    migrations,
    appliedRows: [],
    trackingTableExists: true,
    databaseIdentity: { ...identity, serverAddress: "192.0.2.20" },
  });
  const differentTrackingState = createMigrationPlan({
    migrations,
    appliedRows: [],
    trackingTableExists: false,
    databaseIdentity: identity,
  });

  assert.notEqual(base.digest, differentDatabase.digest);
  assert.notEqual(base.digest, differentServer.digest);
  assert.notEqual(base.digest, differentTrackingState.digest);
});

test("modified applied migration is rejected", () => {
  assert.throws(
    () => createMigrationPlan({
      migrations,
      appliedRows: [{ name: "0001_integrity_indexes.sql", sha256: "f".repeat(64) }],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /Applied migration was modified: 0001_integrity_indexes\.sql/,
  );
});

test("untracked historical migration records block the plan", () => {
  assert.throws(
    () => createMigrationPlan({
      migrations,
      appliedRows: [{ name: "0000_removed_migration.sql", sha256: "c".repeat(64) }],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /missing from this checkout/,
  );
});

test("inconsistent tracking state and non-public schema are rejected", () => {
  assert.throws(
    () => createMigrationPlan({
      migrations,
      appliedRows: [{ name: "0001_integrity_indexes.sql", sha256: "a".repeat(64) }],
      trackingTableExists: false,
      databaseIdentity: identity,
    }),
    /tracking table does not exist/,
  );
  assert.throws(
    () => createMigrationPlan({
      migrations,
      appliedRows: [],
      trackingTableExists: true,
      databaseIdentity: { ...identity, schema: "private" },
    }),
    /explicit public schema/,
  );
});

test("only an empty public schema with the immutable bootstrap file may bootstrap", () => {
  assert.equal(classifyMigrationBaseline({
    trackingTableExists: false,
    publicTableCount: 0,
    migrationNames: ["0000_familiar_speedball.sql", "0001_integrity_indexes.sql"],
  }), "bootstrap");
  assert.equal(classifyMigrationBaseline({
    trackingTableExists: true,
    publicTableCount: 0,
    migrationNames: ["0000_familiar_speedball.sql"],
  }), "tracked");
  assert.equal(classifyMigrationBaseline({
    trackingTableExists: false,
    publicTableCount: 1,
    migrationNames: ["0000_familiar_speedball.sql"],
  }), "untracked-existing-schema");
  assert.equal(classifyMigrationBaseline({
    trackingTableExists: false,
    publicTableCount: 0,
    migrationNames: ["0001_integrity_indexes.sql"],
  }), "empty-without-baseline");
  assert.throws(() => classifyMigrationBaseline({
    trackingTableExists: false,
    publicTableCount: -1,
    migrationNames: [],
  }), /Public table count is invalid/u);
});

test("invalid migration filenames, duplicate files, and malformed hashes are rejected", () => {
  assert.throws(
    () => createMigrationPlan({
      migrations: [{ name: "../unsafe.sql", sha256: "a".repeat(64), sql: "" }],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /Invalid migration filename/,
  );
  assert.throws(
    () => createMigrationPlan({
      migrations: [
        { name: "0001_example.sql", sha256: "a".repeat(64), sql: "" },
        { name: "0001_example.sql", sha256: "b".repeat(64), sql: "" },
      ],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /Duplicate migration filename/,
  );
  assert.throws(
    () => createMigrationPlan({
      migrations: [{ name: "0001_example.sql", sha256: "not-a-digest", sql: "" }],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /Invalid SHA-256/,
  );
});

test("duplicate numeric migration sequence numbers are rejected even when filenames differ", () => {
  assert.throws(
    () => createMigrationPlan({
      migrations: [
        { name: "0009_account_policy_consents.sql", sha256: "a".repeat(64), sql: "SELECT 1;" },
        { name: "0009_ambiguous_write_recovery.sql", sha256: "b".repeat(64), sql: "SELECT 2;" },
      ],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /Duplicate migration sequence number: 0009/,
  );
});

test("documented legacy migration pairs reject a third file sharing the same sequence", () => {
  assert.throws(
    () => createMigrationPlan({
      migrations: [
        { name: "0016_community_forum_moderation.sql", sha256: "a".repeat(64), sql: "SELECT 1;" },
        { name: "0016_orcid_oauth.sql", sha256: "b".repeat(64), sql: "SELECT 2;" },
        { name: "0016_future_collision.sql", sha256: "c".repeat(64), sql: "SELECT 3;" },
      ],
      trackingTableExists: true,
      databaseIdentity: identity,
    }),
    /Duplicate migration sequence number: 0016/,
  );
});

test("bootstrap migration precedes additive migrations and contains no destructive schema drops", async () => {
  const directory = fileURLToPath(new URL("../migrations/", import.meta.url));
  const files = await loadMigrationFiles(directory);
  assert.equal(files[0].name, "0000_familiar_speedball.sql");
  assert.match(files[0].sql, /CREATE TABLE "user"/u);
  assert.doesNotMatch(files[0].sql, /\b(?:DROP TABLE|DROP SCHEMA|DROP DATABASE|TRUNCATE)\b/iu);
});

test("checked-in migration directory permits only the documented immutable legacy collisions", async () => {
  const directory = fileURLToPath(new URL("../migrations/", import.meta.url));
  const files = await loadMigrationFiles(directory);
  const bySequence = new Map();

  for (const { name } of files) {
    const sequence = name.slice(0, 4);
    const names = bySequence.get(sequence) ?? [];
    names.push(name);
    bySequence.set(sequence, names);
  }

  const collisions = [...bySequence.entries()]
    .filter(([, names]) => names.length > 1)
    .map(([sequence, names]) => [sequence, names.sort()]);
  assert.deepEqual(
    collisions,
    DOCUMENTED_LEGACY_COLLISIONS.map(({ sequence, names }) => [sequence, [...names].sort()]),
  );
  assert.ok(files.some(({ name }) => name === "0018_forum_moderation_audit_compatibility.sql"));
});

test("repository gap audit warns about documented legacy collisions instead of failing strict mode", () => {
  const { findings } = auditRepositoryGaps();
  const migrationHigh = findings.filter(({ severity, code }) => severity === "high" && code.includes("migration"));
  const legacy = findings.filter(({ code }) => code === "documented-legacy-migration-sequence");

  assert.deepEqual(migrationHigh, []);
  assert.equal(legacy.length, 3);
  assert.ok(legacy.every(({ severity }) => severity === "medium"));
});
