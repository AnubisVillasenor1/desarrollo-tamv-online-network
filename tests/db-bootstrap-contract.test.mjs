import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tableNames = (sql) => [...sql.matchAll(
  /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?([A-Za-z_][A-Za-z0-9_]*)"?/giu,
)].map((match) => match[1].toLowerCase());

test("bootstrap delegates to the canonical migration runner with a digest-bound empty-schema guard", async () => {
  const [bootstrap, migrator] = await Promise.all([
    readFile(path.join(root, "scripts/db-bootstrap.mjs"), "utf8"),
    readFile(path.join(root, "scripts/db-migrate.mjs"), "utf8"),
  ]);

  assert.ok(bootstrap.includes('path.join(root, "scripts", "db-migrate.mjs")'));
  assert.ok(bootstrap.includes("--bootstrap-only"));
  assert.ok(bootstrap.includes("--plan-digest"));
  assert.equal(bootstrap.includes("readFile("), false, "bootstrap must not execute a second schema source");
  assert.equal(bootstrap.includes("baseSql"), false, "bootstrap must not execute a second schema source");
  assert.equal(bootstrap.includes("client.query("), false, "bootstrap must delegate SQL to the canonical runner");
  assert.ok(migrator.includes('bootstrapOnly && baselineMode !== "bootstrap"'));
  assert.ok(migrator.includes("pg_try_advisory_lock"));
  assert.ok(migrator.includes("expectedDigest !== plan.digest"));
});

test("the retained Drizzle snapshot is never replayed beside the overlapping 0000 baseline", async () => {
  const [snapshot, baseline, bootstrap] = await Promise.all([
    readFile(path.join(root, "database/base-schema.sql"), "utf8"),
    readFile(path.join(root, "migrations/0000_familiar_speedball.sql"), "utf8"),
    readFile(path.join(root, "scripts/db-bootstrap.mjs"), "utf8"),
  ]);
  const snapshotTables = new Set(tableNames(snapshot));
  const baselineTables = new Set(tableNames(baseline));
  const overlap = [...snapshotTables].filter((name) => baselineTables.has(name));

  assert.ok(overlap.length > 0, "fixture should preserve awareness of the historical overlapping schema sources");
  assert.equal(bootstrap.includes("database/base-schema.sql"), false);
  assert.ok(snapshot.includes("Never execute it together with migrations/0000_*.sql"));
});
