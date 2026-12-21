import test from "node:test";
import assert from "node:assert/strict";

/**
 * Guarded integration test for PgCreatorGovernanceStore.
 * Runs only when TAMV_CREATOR_GOVERNANCE_INTEGRATION=1 and DATABASE_URL is set.
 * Requires migration 0062_creator_governance_records.sql applied on a disposable/test DB.
 */
const enabled = process.env.TAMV_CREATOR_GOVERNANCE_INTEGRATION === "1" && !!process.env.DATABASE_URL;

test("creator governance db integration (guarded)", { skip: !enabled }, async () => {
  const { PgCreatorGovernanceStore } = await import("../lib/governance/creator/store-db.ts");
  const store = new PgCreatorGovernanceStore();
  const at = new Date().toISOString();
  const rec = await store.append({
    id: `cg-int-${Date.now()}`,
    phase: "proposal",
    actor: "integration-test",
    reason: "integration append",
    at,
  });
  assert.ok(rec.hash);
  const v = await store.verify();
  assert.equal(v.ok, true);
  assert.ok(v.count >= 1);
});
