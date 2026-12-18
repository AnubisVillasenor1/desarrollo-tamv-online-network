import assert from "node:assert/strict";
import test from "node:test";
import { executeGovernedTool } from "../lib/governance/execution-gateway.ts";

const context = (overrides = {}) => ({
  authenticated: true,
  principalId: "user-1",
  tenantId: "tenant-a",
  grantedScopes: ["knowledge:read"],
  environment: "test",
  consent: { verified: true, purposes: ["knowledge.lookup"], subjectId: "user-1" },
  ...overrides,
});

const contract = (overrides = {}) => ({
  id: "knowledge.lookup",
  version: "1.0.0",
  capability: "knowledge.search",
  purpose: "knowledge.lookup",
  requiresConsent: true,
  validateInput: (value) => value !== null && typeof value === "object" && typeof value.query === "string",
  execute: async (input, identity) => ({ answer: input.query, tenant: identity.tenantId }),
  ...overrides,
});

function fixture(overrides = {}) {
  const events = [];
  let calls = 0;
  const suppliedContract = overrides.contract ?? {};
  const execute = suppliedContract.execute ?? (async (input, identity) => ({
    answer: input.query,
    tenant: identity.tenantId,
  }));
  const tool = contract({
    ...suppliedContract,
    execute: async (input, identity) => {
      calls += 1;
      return execute(input, identity);
    },
  });
  return {
    events,
    tool,
    contracts: new Map([[tool.id, tool]]),
    audit: async (event) => { events.push(event); },
    calls: () => calls,
    context: context(overrides.context),
  };
}

const request = (overrides = {}) => ({
  contractId: "knowledge.lookup",
  principalId: "user-1",
  tenantId: "tenant-a",
  purpose: "knowledge.lookup",
  input: { query: "TAMV" },
  ...overrides,
});

test("executes a registered tool only after policy gates and records correlated metadata-only audit", async () => {
  const f = fixture();
  const result = await executeGovernedTool(request(), f.context, f.contracts, f.audit);
  assert.equal(result.ok, true);
  assert.deepEqual(result.output, { answer: "TAMV", tenant: "tenant-a" });
  assert.equal(result.executionState, "completed");
  assert.equal(f.calls(), 1);
  assert.deepEqual(f.events.map((event) => event.outcome), ["started", "succeeded"]);
  assert.equal(f.events[0].executionId, result.executionId);
  assert.equal(f.events[1].executionId, result.executionId);
  assert.match(f.events[0].inputDigest, /^sha256:[a-f0-9]{64}$/);
  assert.match(f.events[1].outputDigest, /^sha256:[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(f.events).includes("TAMV"), false);
  assert.equal(JSON.stringify(f.events).includes("user-1"), false);
});

test("denies cross-tenant identity before tool execution", async () => {
  const f = fixture();
  const result = await executeGovernedTool(request({ tenantId: "tenant-b" }), f.context, f.contracts, f.audit);
  assert.deepEqual({ ok: result.ok, status: result.status, code: result.code }, {
    ok: false, status: 403, code: "IDENTITY_OR_TENANT_MISMATCH",
  });
  assert.equal(result.executionState, "not_started");
  assert.equal(f.calls(), 0);
  assert.equal(f.events[0].outcome, "denied");
});

test("denies missing capability scope and unverified consent", async (t) => {
  await t.test("missing scope", async () => {
    const f = fixture({ context: { grantedScopes: [] } });
    const result = await executeGovernedTool(request(), f.context, f.contracts, f.audit);
    assert.equal(result.ok, false);
    assert.equal(result.code, "MISSING_SCOPE");
    assert.equal(f.calls(), 0);
  });
  await t.test("unverified consent", async () => {
    const f = fixture({ context: { consent: { verified: false, purposes: ["knowledge.lookup"] } } });
    const result = await executeGovernedTool(request(), f.context, f.contracts, f.audit);
    assert.equal(result.ok, false);
    assert.equal(result.code, "VERIFIED_CONSENT_REQUIRED");
    assert.equal(f.calls(), 0);
  });
});

test("denies a purpose mismatch and invalid input schema", async (t) => {
  await t.test("purpose mismatch", async () => {
    const f = fixture();
    const result = await executeGovernedTool(request({ purpose: "other.purpose" }), f.context, f.contracts, f.audit);
    assert.equal(result.ok, false);
    assert.equal(result.code, "PURPOSE_NOT_AUTHORIZED");
    assert.equal(f.calls(), 0);
  });
  await t.test("schema rejection", async () => {
    const f = fixture();
    const result = await executeGovernedTool(request({ input: { query: 42 } }), f.context, f.contracts, f.audit);
    assert.equal(result.ok, false);
    assert.equal(result.code, "INPUT_SCHEMA_REJECTED");
    assert.equal(f.calls(), 0);
  });
});

test("fails closed when the audit sink is unavailable before execution", async () => {
  const f = fixture();
  const result = await executeGovernedTool(request(), f.context, f.contracts, async () => {
    throw new Error("sensitive internal error");
  });
  assert.equal(result.ok, false);
  assert.equal(result.status, 503);
  assert.equal(result.code, "AUDIT_UNAVAILABLE");
  assert.equal(result.executionState, "not_started");
  assert.equal(f.calls(), 0);
  assert.equal(JSON.stringify(result).includes("sensitive internal error"), false);
});

test("enforces input limits before execution", async () => {
  const f = fixture();
  const result = await executeGovernedTool(
    request({ input: { query: "x".repeat(500) } }),
    f.context,
    f.contracts,
    f.audit,
    { maxInputBytes: 64 },
  );
  assert.equal(result.ok, false);
  assert.equal(result.code, "INPUT_SIZE_LIMIT_EXCEEDED");
  assert.equal(result.executionState, "not_started");
  assert.equal(f.calls(), 0);
});

test("an oversized output is suppressed after completion without inviting a blind retry", async () => {
  const f = fixture({ contract: { execute: async () => ({ data: "x".repeat(500) }) } });
  const result = await executeGovernedTool(request(), f.context, f.contracts, f.audit, { maxOutputBytes: 64 });
  assert.equal(result.ok, false);
  assert.equal(result.status, 500);
  assert.equal(result.code, "OUTPUT_SIZE_LIMIT_EXCEEDED");
  assert.equal(result.executionState, "completed");
  assert.equal(result.retryable, false);
  assert.equal(f.calls(), 1);
  assert.equal(f.events.at(-1).outcome, "succeeded");
  assert.equal(f.events.at(-1).reasonCode, "OUTPUT_SUPPRESSED_SIZE_LIMIT_EXCEEDED");
});

test("a tool exception produces an unknown outcome, not a false no-effect failure", async () => {
  const f = fixture({ contract: { execute: async () => { throw new Error("lost upstream response"); } } });
  const result = await executeGovernedTool(request(), f.context, f.contracts, f.audit);
  assert.equal(result.ok, false);
  assert.equal(result.status, 503);
  assert.equal(result.code, "EXECUTION_OUTCOME_UNKNOWN");
  assert.equal(result.executionState, "unknown");
  assert.equal(result.retryable, false);
  assert.equal(f.calls(), 1);
  assert.equal(f.events.at(-1).outcome, "unknown");
  assert.equal(JSON.stringify(f.events).includes("lost upstream response"), false);
});

test("a lost terminal audit append does not invite replay after execution completed", async () => {
  const f = fixture();
  let terminalAttempts = 0;
  const audit = async (event) => {
    if (event.outcome === "succeeded") {
      terminalAttempts += 1;
      throw new Error("audit store unavailable");
    }
    f.events.push(event);
  };
  const result = await executeGovernedTool(request(), f.context, f.contracts, audit);
  assert.equal(result.ok, false);
  assert.equal(result.status, 503);
  assert.equal(result.code, "AUDIT_COMMIT_FAILED_AFTER_EXECUTION");
  assert.equal(result.executionState, "completed");
  assert.equal(result.retryable, false);
  assert.equal(terminalAttempts, 1);
  assert.equal(f.calls(), 1);
});

test("unknown contracts are denied and never dynamically resolved", async () => {
  const f = fixture();
  const result = await executeGovernedTool(request({ contractId: "shell.execute" }), f.context, f.contracts, f.audit);
  assert.equal(result.ok, false);
  assert.equal(result.code, "CONTRACT_NOT_REGISTERED");
  assert.equal(f.calls(), 0);
});
