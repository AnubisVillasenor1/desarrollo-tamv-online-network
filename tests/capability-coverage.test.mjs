import test from "node:test";
import assert from "node:assert/strict";
import { validateCoverageRegistry } from "../scripts/validate-capability-coverage.mjs";

function registry(capabilities = [{
  id: "TEST-CAPABILITY-001",
  domain: "test",
  title: "Example capability",
  priority: "P0",
  status: "needs_verification",
  existingEvidence: [],
  acceptance: ["Reject unauthorized action"],
  testsRequired: ["unit", "negative"],
  owner: "test"
}]) {
  return { schemaVersion: "tamv.capability-coverage.v1", capabilities };
}

test("accepts a coverage registry with explicit unverified status", () => {
  const result = validateCoverageRegistry(registry());
  assert.equal(result.status, "valid");
  assert.equal(result.capabilityCount, 1);
  assert.equal(result.unverifiedCount, 1);
});

test("rejects malformed JSON and unsupported schema", () => {
  assert.throws(() => validateCoverageRegistry("{"), /valid JSON/);
  assert.throws(() => validateCoverageRegistry({ schemaVersion: "other", capabilities: [] }), /schemaVersion/);
});

test("rejects duplicate capability identifiers", () => {
  const item = registry().capabilities[0];
  assert.throws(() => validateCoverageRegistry(registry([item, { ...item }])), /Duplicate capability id/);
});

test("does not allow production status without production evidence", () => {
  const item = { ...registry().capabilities[0], status: "production" };
  assert.throws(() => validateCoverageRegistry(registry([item])), /without productionEvidence/);
});

test("does not allow tested status without test evidence", () => {
  const item = { ...registry().capabilities[0], status: "tested" };
  assert.throws(() => validateCoverageRegistry(registry([item])), /without testEvidence/);
});

test("requires actionable acceptance criteria and test categories", () => {
  const item = registry().capabilities[0];
  assert.throws(() => validateCoverageRegistry(registry([{ ...item, acceptance: [] }])), /acceptance criteria/);
  assert.throws(() => validateCoverageRegistry(registry([{ ...item, testsRequired: [] }])), /test category/);
});
