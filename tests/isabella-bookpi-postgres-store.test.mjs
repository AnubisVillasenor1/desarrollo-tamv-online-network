import test from "node:test";
import assert from "node:assert/strict";
import { BookpiEvidenceRegistry, computeBookpiEvidenceDigest } from "../lib/isabella/cognitive/bookpi-evidence-registry.ts";
import { PostgresBookpiEvidenceStore } from "../lib/isabella/cognitive/bookpi-postgres-store.ts";
import { BookpiEvidenceRegistry, computeBookpiEvidenceDigest } from "../lib/isabella/cognitive/bookpi-evidence-registry.ts";

const unsignedRecord = {
  schema: "tamv.bookpi.evidence.v1",
  id: "doc:postgres-test",
  kind: "document",
  source: "fixture",
  title: "Postgres adapter fixture",
  contentSha256: "a".repeat(64),
  createdAt: "2026-12-23T12:00:00.000Z",
  metadata: {},
};
const record = { ...unsignedRecord, digest: computeBookpiEvidenceDigest(unsignedRecord) };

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

  const corruptDigest = "f".repeat(64);
  const corruptedStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record, digest: corruptDigest }] }),
  });
  assert.equal((await corruptedStore.get(record.id)).digest, corruptDigest);
  assert.notEqual((await corruptedStore.get(record.id)).digest, record.digest);
});

test("PostgreSQL BookPI adapter fails closed when the independent digest is missing", async () => {
  const store = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record }] }),
  });
  assert.equal((await store.get(record.id)).digest, "");
});

test("BookPI registry rejects a row whose persisted digest differs from its canonical record", async () => {
  const store = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record, digest: "f".repeat(64) }] }),
  });
  const registry = new BookpiEvidenceRegistry(store);
  assert.deepEqual(await registry.resolve(record.id), {
    ok: false,
    code: "EVIDENCE_DIGEST_MISMATCH",
  });
});

test("PostgreSQL BookPI adapter rejects a mismatched independent digest even for a canonically valid record", async () => {
  assert.equal(computeBookpiEvidenceDigest(unsignedRecord), record.digest);

  const mismatchedColumnStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record, digest: "c".repeat(64) }] }),
  });
  assert.deepEqual(await mismatchedColumnStore.get(record.id), { ...record, digest: "" });
  const mismatchedColumnRegistry = new BookpiEvidenceRegistry(mismatchedColumnStore);
  assert.deepEqual(await mismatchedColumnRegistry.resolve(record.id), { ok: false, code: "EVIDENCE_DIGEST_MISMATCH" });

  const missingColumnStore = new PostgresBookpiEvidenceStore({
    query: async () => ({ rowCount: 1, rows: [{ record }] }),
  });
  const missingColumnRegistry = new BookpiEvidenceRegistry(missingColumnStore);
  assert.deepEqual(await missingColumnRegistry.resolve(record.id), { ok: false, code: "EVIDENCE_DIGEST_MISMATCH" });
});
