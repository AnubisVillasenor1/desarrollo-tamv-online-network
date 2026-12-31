import test from "node:test";
import assert from "node:assert/strict";
import { PostgresBookpiEvidenceStore } from "../lib/isabella/cognitive/bookpi-postgres-store.ts";

const record = {
  schema: "tamv.bookpi.evidence.v1",
  id: "doc:postgres-test",
  kind: "document",
  source: "fixture",
  title: "Postgres adapter fixture",
  contentSha256: "a".repeat(64),
  createdAt: "2026-12-23T12:00:00.000Z",
  metadata: {},
  digest: "b".repeat(64),
};

test("PostgreSQL BookPI adapter uses parameterized, append-only insert", async () => {
  const calls = [];
  const pool = {
    query: async (sql, values) => {
      calls.push({ sql, values });
      return { rowCount: 1, rows: [] };
    },
  };
  const store = new PostgresBookpiEvidenceStore(pool);
  assert.equal(await store.putIfAbsent(record), "inserted");
  assert.ok(calls[0].sql.includes("ON CONFLICT (id) DO NOTHING"));
  assert.deepEqual(calls[0].values, [record.id, JSON.stringify(record), record.digest]);
  assert.ok(!calls[0].sql.includes(record.id));
});

test("PostgreSQL BookPI adapter returns exists without replacing an identifier", async () => {
  const calls = [];
  const pool = {
    query: async (sql, values) => {
      calls.push({ sql, values });
      return { rowCount: 0, rows: [] };
    },
  };
  const store = new PostgresBookpiEvidenceStore(pool);
  assert.equal(await store.putIfAbsent(record), "exists");
  assert.match(calls[0].sql, /DO NOTHING/);
});

test("PostgreSQL BookPI adapter returns object-shaped records only when JSON and column digests agree", async () => {
  const pool = {
    query: async () => ({ rowCount: 1, rows: [{ record, digest: record.digest }] }),
  };
  const store = new PostgresBookpiEvidenceStore(pool);
  assert.deepEqual(await store.get(record.id), record);

  const malformedStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record: "not-json-object", digest: record.digest }] }),
  });
  assert.equal(await malformedStore.get(record.id), null);
});

test("PostgreSQL BookPI adapter marks a record invalid when the persisted digests disagree", async () => {
  const mismatchedColumnStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record, digest: "c".repeat(64) }] }),
  });
  assert.equal((await mismatchedColumnStore.get(record.id)).digest, "");

  const missingColumnStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record }] }),
  });
  assert.equal((await missingColumnStore.get(record.id)).digest, "");
});
