import test from "node:test";
import assert from "node:assert/strict";

import { evaluateActionContract, normalizeActionRequest } from "../lib/governance/action-contract.ts";
import { GovernanceLedger } from "../lib/governance/governance-ledger.ts";

test("governance ledger records decision and effect with verifiable chain", () => {
  const req = normalizeActionRequest({
    contract_version: "TAMV-ACTION-CONTRACT-V1",
    action_id: "act-1", session_id: "s1", tenant_id: "t1", principal_id: "u1", agent_id: "billing",
    runtime_version: "test", purpose: "checkout", action: "create_checkout", resource: "plan:pro",
    destination: "stripe", effect_class: "payment", arguments_digest: "sha256:x", policy_digest: "sha256:p",
    requested_at: "2026-12-30T00:00:00.000Z", evidence_state: "implemented",
  });
  const decision = evaluateActionContract({ request: req, policyKnown: true, policyAllows: true, identityVerified: true, revocationChecked: true, humanApprovalVerified: true, evaluated_at: "2026-12-30T00:00:01.000Z" });
  const ledger = new GovernanceLedger();
  const d = ledger.recordDecision(decision, { source: "test" });
  const e = ledger.recordEffect("act-1", "ALLOW", "effect_confirmed", { provider: "stripe" }, "2026-12-30T00:00:02.000Z");
  assert.match(d.evidenceId, /^[a-f0-9]{64}$/);
  assert.equal(d.receipt.effect_state, "decision_made");
  assert.equal(e.receipt.effect_state, "effect_confirmed");
  assert.equal(ledger.verify(), true);
});
