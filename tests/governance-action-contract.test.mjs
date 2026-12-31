import test from "node:test";
import assert from "node:assert/strict";

import { assertExecutionPermission, evaluateActionContract, normalizeActionRequest } from "../lib/governance/action-contract.ts";

const base = {
  contract_version: "TAMV-ACTION-CONTRACT-V1",
  action_id: "act-1",
  session_id: "sess-1",
  tenant_id: "tenant-1",
  principal_id: "user-1",
  agent_id: "isabella",
  runtime_version: "local-dev",
  purpose: "test",
  action: "publish_post",
  resource: "post:1",
  destination: "tamv:feed",
  effect_class: "publish",
  arguments_digest: "sha256:abc",
  policy_digest: "sha256:policy",
  requested_at: "2026-12-30T00:00:00.000Z",
  evidence_state: "implemented",
};

test("normalizeActionRequest accepts canonical request", () => {
  const req = normalizeActionRequest(base);
  assert.equal(req.action_id, "act-1");
  assert.equal(req.effect_class, "publish");
});

test("client human approval claim is not authoritative", () => {
  const req = normalizeActionRequest({ ...base, human_approved_claim: true });
  const decision = evaluateActionContract({
    request: req,
    policyKnown: true,
    policyAllows: true,
    identityVerified: true,
    revocationChecked: true,
    humanApprovalVerified: false,
    evaluated_at: "2026-12-30T00:00:01.000Z",
  });
  assert.equal(decision.decision, "APPROVAL_REQUIRED");
  assert.equal(decision.permission_issued, false);
});

test("missing policy/identity/revocation fails closed", () => {
  const req = normalizeActionRequest({ ...base, effect_class: "read", action: "read_doc" });
  const decision = evaluateActionContract({
    request: req,
    policyKnown: false,
    policyAllows: true,
    identityVerified: true,
    revocationChecked: true,
    humanApprovalVerified: false,
    evaluated_at: "2026-12-30T00:00:01.000Z",
  });
  assert.equal(decision.decision, "POLICY_ERROR");
  assert.throws(() => assertExecutionPermission(decision, "2026-12-30T00:00:02.000Z"));
});

test("allow issues permission only for verified low-risk/approved case", () => {
  const req = normalizeActionRequest({ ...base, effect_class: "read", action: "read_doc" });
  const decision = evaluateActionContract({
    request: req,
    policyKnown: true,
    policyAllows: true,
    identityVerified: true,
    revocationChecked: true,
    humanApprovalVerified: false,
    evaluated_at: "2026-12-30T00:00:01.000Z",
  });
  assert.equal(decision.decision, "ALLOW");
  assert.doesNotThrow(() => assertExecutionPermission(decision, "2026-12-30T00:00:02.000Z"));
});
