import test from "node:test";
import assert from "node:assert/strict";
import { evaluateChildSafety } from "../lib/governance/child-safety.ts";

const base = {
  ageAssurance: "adult",
  action: "publish_content",
  authenticated: true,
  consentPresent: true,
  consentPurposeMatches: true,
  recipientKnown: true
};

test("allows a low-risk action only when required controls are present", () => {
  assert.equal(evaluateChildSafety(base).outcome, "ALLOW");
  assert.equal(evaluateChildSafety({ ...base, authenticated: false }).outcome, "DENY");
});

test("denies precise location sharing for minors and unknown age", () => {
  for (const ageAssurance of ["minor", "unknown"]) {
    const decision = evaluateChildSafety({ ...base, ageAssurance, action: "share_precise_location" });
    assert.equal(decision.allowed, false);
    assert.equal(decision.outcome, "DENY");
  }
});

test("escalates direct messages for minor or unknown age", () => {
  for (const ageAssurance of ["minor", "unknown"]) {
    const decision = evaluateChildSafety({ ...base, ageAssurance, action: "direct_message" });
    assert.equal(decision.outcome, "ESCALATE");
    assert.equal(decision.requiresHumanReview, true);
  }
});

test("denies offline meeting coordination when age is not verified adult", () => {
  const decision = evaluateChildSafety({ ...base, ageAssurance: "unknown", action: "arrange_offline_meeting" });
  assert.equal(decision.outcome, "DENY");
});

test("keeps abuse reporting available while escalating review", () => {
  const decision = evaluateChildSafety({ ...base, authenticated: false, consentPresent: false, action: "report_abuse" });
  assert.equal(decision.allowed, true);
  assert.equal(decision.requiresHumanReview, true);
});

test("rejects malformed requests and denies mismatched consent", () => {
  assert.throws(() => evaluateChildSafety({ ...base, action: "unknown" }), /invalid/);
  assert.equal(evaluateChildSafety({ ...base, consentPurposeMatches: false }).outcome, "DENY");
});
