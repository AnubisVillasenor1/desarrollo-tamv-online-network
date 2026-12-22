import test from "node:test";
import assert from "node:assert/strict";

/**
 * Guarded integration test for PgEvidenceGraphStore.
 * Runs only when TAMV_EVIDENCE_GRAPH_INTEGRATION=1 and DATABASE_URL is set.
 * Requires migration 0061_bookpi_evidence_graph.sql applied on a disposable/test DB.
 */
const enabled = process.env.TAMV_EVIDENCE_GRAPH_INTEGRATION === "1" && !!process.env.DATABASE_URL;

test("bookpi evidence graph db integration (guarded)", { skip: !enabled }, async (t) => {
  const { pool } = await import("../lib/db/pool.ts");
  t.after(() => pool.end());
  const { PgEvidenceGraphStore } = await import("../lib/evidence/graph-db.ts");
  const store = new PgEvidenceGraphStore();
  const at = new Date().toISOString();
  const rec = await store.append({
    kind: "test",
    ref: `integration:${at}`,
    title: "Integration append",
    status: "verified",
    actor: "integration-test",
    metadata: { guarded: true },
  }, at);
  assert.ok(rec.hash);
  const concurrent = await Promise.all([1, 2].map(i => store.append({
    kind: "test", ref: "parallel:" + i, title: "Concurrent append", status: "verified",
  }, at)));
  assert.notEqual(concurrent[0].at, concurrent[1].at);
  assert.equal((await store.verify(1)).ok, false);
  const v = await store.verify();
  assert.equal(v.ok, true);
  assert.ok(v.count >= 3);
});
