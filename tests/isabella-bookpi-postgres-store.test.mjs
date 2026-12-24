import test from "node:test";
import assert from "node:assert/strict";
import { PostgresBookpiEvidenceStore } from "../lib/isabella/cognitive/bookpi-postgres-store.ts";
import type { BookpiEvidenceRecord } from "../lib/isabella/cognitive/bookpi-evidence-registry.ts";

const record: BookpiEvidenceRecord = {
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
  const calls: Array<{ sql: string; values?: unknown[] }> = [];
  const pool = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      return { rowCount: 1, rows: [] };
    },
  };
  const store = new PostgresBookpiEvidenceStore(pool as never);
  assert.equal(await store.putIfAbsent(record), "inserted");
  assert.match(calls[0].sql, /ON CONFLICT \(id\) DO NOTHING/);
  assert.deepEqual(calls[0].values, [record.id, JSON.stringify(record), record.digest]);
  assert.ok(!calls[0].sql.includes(record.id));
});

test("PostgreSQL BookPI adapter returns exists without replacing an identifier", async () => {
  const calls: Array<{ sql: string; values?: unknown[] }> = [];
  const pool = {
    query: async (sql: string, values?: unknown[]) => {
      calls.push({ sql, values });
      return { rowCount: 0, rows: [] };
    },
  };
  const store = new PostgresBookpiEvidenceStore(pool as never);
  assert.equal(await store.putIfAbsent(record), "exists");
  assert.match(calls[0].sql, /DO NOTHING/);
});

test("PostgreSQL BookPI adapter only returns object-shaped records", async () => {
  const pool = {
    query: async () => ({ rowCount: 1, rows: [{ record }] }),
  };
  const store = new PostgresBookpiEvidenceStore(pool as never);
  assert.deepEqual(await store.get(record.id), record);
  const malformedStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record: "not-json-object" }] }),
  } as never);
  assert.equal(await malformedStore.get(record.id), null);
});
