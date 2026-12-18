import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);

async function source(path) {
  return readFile(new URL(path, root), "utf8");
}

test("MSR v2 transactional migration has strict idempotency and atomic outbox constraints", async () => {
  const migration = await source("migrations/0013_msr_v2_transactional.sql");
  assert.match(migration, /UNIQUE INDEX IF NOT EXISTS idx_msr_idempotency_strict_uniq[\s\S]*tenant_id, principal_id, idempotency_scope, idempotency_key/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.msr_receipts/u);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.msr_outbox/u);
  assert.match(migration, /UNIQUE \(receipt_id, event_type\)/u);
  assert.match(migration, /ON DELETE RESTRICT/u);
  assert.match(migration, /checkpoint_root varchar\(71\)/u);
  assert.doesNotMatch(migration, /^(BEGIN|COMMIT);/mu);
});

test("MSR v2 issue route binds identity to authenticated session, not caller headers", async () => {
  const route = await source("app/api/v2/msr/receipts/issue/route.ts");
  assert.match(route, /auth\.api\.getSession\(\{ headers: request\.headers \}\)/u);
  assert.match(route, /principalId: session\.user\.id/u);
  assert.match(route, /tenantId: "default"/u);
  assert.match(route, /hasPrototypeMutationKey\(body\)/u);
  assert.match(route, /UNSAFE_OBJECT_KEY/u);
  assert.match(route, /scanReceiptPrivacy\(\{/u);
  assert.match(route, /operation: parsed\.data\.operation/u);
  assert.doesNotMatch(route, /headers\.get\(["']x-tamv-(tenant|principal)-id/u);
});

test("MSR v2 issue route places idempotency, receipt, and outbox writes inside one transaction callback", async () => {
  const route = await source("app/api/v2/msr/receipts/issue/route.ts");
  const start = route.indexOf("db.transaction(async (tx) => {");
  const end = route.indexOf("\n    });", start);
  assert.ok(start >= 0 && end > start, "transaction callback boundaries must exist");
  const transaction = route.slice(start, end);
  assert.match(transaction, /onConflictDoNothing\(\)\.returning/u);
  assert.match(transaction, /tx\.insert\(msrReceipts\)/u);
  assert.match(transaction, /tx\.insert\(msrOutbox\)/u);
    assert.match(transaction, /tx\.update\(msrIdempotencyKeys\)/u);
    assert.match(route, /evidenceState: receipt\.state/u);
    assert.match(transaction, /MSR_IDEMPOTENCY_KEY_REUSED/u);
});

test("issued receipts evaluate a trusted server policy fail-closed and default to manual review", async () => {
  const route = await source("app/api/v2/msr/receipts/issue/route.ts");
  assert.match(route, /loadTrustedPolicyRegistry\(process\.env\)/u);
  assert.match(route, /MSR_POLICY_REGISTRY_INVALID/u);
  assert.match(route, /let receiptState: ReceiptState = "MANUAL_REVIEW"/u);
  assert.match(route, /resolvePolicyEvaluation\(/u);
  assert.match(route, /receiptStateForPolicyAction\(policyEvaluation\.action\)/u);
  assert.match(route, /state: receiptState/u);
  assert.match(route, /policy_evaluated: policyEvaluation !== null/u);
  assert.match(route, /authorized: policyEvaluation\?\.action === "ALLOW"/u);
  assert.match(route, /checkpoint_included: false/u);
  assert.match(route, /checkpointRoot: null/u);
  assert.match(route, /merkleLeafIndex: null/u);
  assert.doesNotMatch(route, /state: "MANUAL_REVIEW"/u);
});

test("MSR v2 receipt retrieval enforces owner scope and RFC 9457 errors", async () => {
  const route = await source("app/api/v2/msr/receipts/[id]/route.ts");
  assert.match(route, /principalId, session\.user\.id/u);
  assert.match(route, /tenantId, "default"/u);
  assert.match(route, /RECEIPT_NOT_FOUND/u);
  assert.match(route, /application\/problem\+json/u);
  assert.match(route, /RECEIPT_ID_INVALID/u);
});

test("MSR v2 database schema is registered in the shared Drizzle instance", async () => {
  const db = await source("lib/db/index.ts");
  const schema = await source("lib/db/schema/msr-v2.ts");
  assert.match(db, /import \* as msrV2Schema from "\.\/schema\/msr-v2"/u);
  assert.match(db, /schema: \{ \.\.\.schema, \.\.\.msrV2Schema \}/u);
  assert.match(schema, /export const msrIdempotencyKeys/u);
  assert.match(schema, /export const msrReceipts/u);
  assert.match(schema, /export const msrOutbox/u);
});
