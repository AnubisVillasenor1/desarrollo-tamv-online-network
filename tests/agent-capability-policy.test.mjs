import test from "node:test";
import assert from "node:assert/strict";
import {
  TAMV_AGENT_CAPABILITIES,
  TAMV_AGENT_POLICY_VERSION,
  evaluateCapability,
  resolveCapabilityEnvironment,
} from "../lib/isabella/agent-capability-policy.ts";

const base = {
  authenticated: true,
  grantedScopes: ["knowledge:read"],
  purpose: "search project knowledge",
  environment: "test",
};

test("deployment environment resolution preserves staging and fails closed on unknown configuration", () => {
  assert.equal(resolveCapabilityEnvironment({ NODE_ENV: "staging" }), "staging");
  assert.equal(resolveCapabilityEnvironment({ NODE_ENV: "production", TAMV_RUNTIME_ENV: "staging" }), "staging");
  assert.equal(resolveCapabilityEnvironment({ NODE_ENV: "production", TAMV_RUNTIME_ENV: "stagin" }), "production");
  assert.equal(resolveCapabilityEnvironment({ NODE_ENV: "unexpected" }), "production");
});

test("policy is versioned and registry is immutable", () => {
  assert.equal(TAMV_AGENT_POLICY_VERSION, "tamv-agent-capability-policy/1.1.0");
  assert.equal(Object.isFrozen(TAMV_AGENT_CAPABILITIES), true);
  assert.equal(Object.isFrozen(TAMV_AGENT_CAPABILITIES["knowledge.search"].requiredScopes), true);
});

test("registered read capability allows an authenticated principal with scope and purpose", () => {
  const decision = evaluateCapability("knowledge.search", base);
  assert.equal(decision.allowed, true);
  assert.equal(decision.reasonCode, "ALLOWED");
  assert.equal(decision.capability, "knowledge.search");
});

test("unknown capabilities fail closed", () => {
  const decision = evaluateCapability("filesystem.delete", base);
  assert.equal(decision.allowed, false);
  assert.equal(decision.reasonCode, "UNKNOWN_CAPABILITY");
  assert.equal(decision.capability, null);
});

test("unauthenticated requests are denied", () => {
  const decision = evaluateCapability("knowledge.search", { ...base, authenticated: false });
  assert.equal(decision.reasonCode, "UNAUTHENTICATED");
});

test("missing or trivial purpose is denied", () => {
  const decision = evaluateCapability("knowledge.search", { ...base, purpose: "  " });
  assert.equal(decision.reasonCode, "PURPOSE_REQUIRED");
});

test("missing scope is denied and names the missing scope", () => {
  const decision = evaluateCapability("knowledge.search", { ...base, grantedScopes: [] });
  assert.equal(decision.reasonCode, "MISSING_SCOPE");
  assert.deepEqual(decision.missingScopes, ["knowledge:read"]);
});

test("mutating capabilities remain disabled by default", () => {
  const decision = evaluateCapability("memory.write", {
    ...base,
    grantedScopes: ["memory:write"],
    approvalGranted: true,
  });
  assert.equal(decision.reasonCode, "DISABLED_BY_DEFAULT");
});

test("external connector invocation remains disabled by default", () => {
  const decision = evaluateCapability("connector.invoke", {
    ...base,
    grantedScopes: ["connector:invoke"],
    approvalGranted: true,
  });
  assert.equal(decision.reasonCode, "DISABLED_BY_DEFAULT");
});

test("shell execution remains unavailable even with scope, approval and rollout flag", () => {
  const decision = evaluateCapability("shell.execute", {
    ...base,
    grantedScopes: ["runtime:shell"],
    approvalGranted: true,
    enabledCapabilities: ["shell.execute"],
  });
  assert.equal(decision.allowed, false);
  assert.equal(decision.reasonCode, "ENVIRONMENT_NOT_ALLOWED");
});

test("deployment promotion is not allowed in production", () => {
  const decision = evaluateCapability("deployment.promote", {
    ...base,
    environment: "production",
    grantedScopes: ["deployment:promote"],
    approvalGranted: true,
  });
  assert.equal(decision.reasonCode, "ENVIRONMENT_NOT_ALLOWED");
});

test("explicitly rolled out connector requires approval", () => {
  const decision = evaluateCapability("connector.invoke", {
    ...base,
    grantedScopes: ["connector:invoke"],
    enabledCapabilities: ["connector.invoke"],
  });
  assert.equal(decision.reasonCode, "APPROVAL_REQUIRED");
});

test("approved connector passes only in an allowed environment", () => {
  const decision = evaluateCapability("connector.invoke", {
    ...base,
    grantedScopes: ["connector:invoke"],
    enabledCapabilities: ["connector.invoke"],
    approvalGranted: true,
  });
  assert.equal(decision.allowed, true);
});

test("decision objects and missing-scope arrays are immutable", () => {
  const decision = evaluateCapability("knowledge.search", base);
  assert.equal(Object.isFrozen(decision), true);
  assert.equal(Object.isFrozen(decision.missingScopes), true);
});
