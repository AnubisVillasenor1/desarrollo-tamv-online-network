import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import { verifyDecisionReceipt } from "../lib/governance/decision-receipt.ts";
import {
  createAgentGovernanceRuntime,
} from "../lib/governance/agent-runtime/governed-tool-runner.ts";
import {
  isPathAllowed,
  parseCapabilityContract,
  requiresCredential,
  requiresHumanApproval,
} from "../lib/governance/agent-runtime/capability-contract.ts";
import { redactSensitiveText } from "../lib/governance/agent-runtime/redaction.ts";
import { routeIntent } from "../lib/governance/agent-runtime/intent-router.ts";
import { parseUnifiedGovernanceCard } from "../lib/governance/unified-card.ts";

const AT = "2026-11-30T00:00:00.000Z";
const AT2 = "2026-11-30T00:00:01.000Z";
const TRUSTED_GOVERNANCE_CONTEXT = {
  governanceFactors: { identity: true, authority: true, policy: true, evidence: true, safety: true },
  consensusApprovals: 2,
};

function card(overrides = {}) {
  return parseUnifiedGovernanceCard({
    schema: "tamv-governance-card/v1",
    cardId: "agent-runtime-test",
    version: "1.0.0",
    posture: "production",
    project: {
      name: "Runtime sintético",
      goals: ["Gobernar antes del efecto"],
      participantsAndRoles: { "agent-1": "operator" },
      decisionProcess: "open-working-groups",
    },
    data: {
      sources: ["Synthetic"],
      consentAndOptOut: "not-applicable",
      piiHandling: "none",
      accessPolicy: "gated",
    },
    model: {
      license: "Apache-2.0",
      attributionMechanism: "none",
      evaluationSuites: [],
      buildProvenance: "illustrative-label-only",
    },
    rules: [
      {
        ruleId: "R-TEST-ALLOW-RESEARCH",
        description: "Permite investigaciones sintéticas",
        actionPrefix: "research.",
        minPosture: "production",
        verdict: "ALLOW",
        conditionKey: null,
        expectedValue: null,
      },
      {
        ruleId: "R-TEST-ALLOW-BILLING",
        description: "Permite evaluar flujos de cobro sintéticos",
        actionPrefix: "billing.",
        minPosture: "production",
        verdict: "ALLOW",
        conditionKey: null,
        expectedValue: null,
      },
      {
        ruleId: "R-TEST-ALLOW-COMMUNITY",
        description: "Permite probar acciones comunitarias bajo la política de seguridad",
        actionPrefix: "community.",
        minPosture: "production",
        verdict: "ALLOW",
        conditionKey: null,
        expectedValue: null,
      },
      {
        ruleId: "R-TEST-ALLOW-UNCLASSIFIED",
        description: "Permite que el gate clasifique intenciones no reconocidas",
        actionPrefix: "unclassified.",
        minPosture: "production",
        verdict: "ALLOW",
        conditionKey: null,
        expectedValue: null,
      },
    ],
    frameworks: ["NIST AI RMF"],
    metadata: { source: "synthetic" },
    updatedAt: AT,
    ...overrides,
  });
}

function contract(overrides = {}) {
  return parseCapabilityContract({
    schema: "tamv-agent-capability/v1",
    contractId: "agent-runtime-contract",
    agentId: "agent-1",
    version: "1.0.0",
    posture: "production",
    allowedTools: ["tool.web.read", "tool.mail.send", "tool.billing.charge"],
    allowedPathPrefixes: ["docs/", "tests/"],
    requireHumanApprovalFor: [],
    credentialRefs: ["mail-ref"],
    credentialTools: [],
    maxCallsPerRun: 5,
    maxEstimatedCostUsd: 1,
    requireKillSwitch: false,
    ...overrides,
  });
}

function runtime(overrides = {}) {
  const {
    contractOverrides,
    cardOverrides,
    credentialProvider,
    initialKillSwitch,
  } = overrides;
  return createAgentGovernanceRuntime({
    card: card(cardOverrides),
    contract: contract(contractOverrides),
    credentialProvider,
    initialKillSwitch,
  });
}

test("capability contracts reject traversal, unknown fields and unlisted credential tools", () => {
  assert.throws(
    () => contract({ allowedPathPrefixes: ["../secret"] }),
    /invalid agent capability contract/,
  );
  assert.throws(
    () => contract({ extraField: true }),
    /invalid agent capability contract/,
  );
  assert.throws(
    () => contract({ credentialTools: ["tool.shell.exec"] }),
    /invalid agent capability contract/,
  );

  const scoped = contract();
  assert.equal(isPathAllowed(scoped, "docs/governance/agent-governance-notebook.md"), true);
  assert.equal(isPathAllowed(scoped, "docs-evil/file.md"), false);
  assert.equal(isPathAllowed(scoped, "..\\secret"), false);
  assert.equal(requiresCredential(scoped, "tool.mail.send"), false);
  assert.equal(requiresHumanApproval(contract({ requireHumanApprovalFor: ["billing."] }), "billing.checkout.create"), true);
});

test("deterministic router classifies known intents and leaves ambiguity unclassified", () => {
  assert.equal(routeIntent("Consulta la fuente de investigación").intent, "research.read");
  assert.equal(routeIntent("Exporta un csv").intent, "data.export");
  assert.equal(routeIntent("Procesa el pago con checkout").intent, "billing.write");
  assert.equal(routeIntent("Haz algo indeterminado").intent, "unclassified");
  assert.equal(routeIntent("").intent, "unclassified");
});

test("deterministic router classifies sensitive community actions", () => {
  assert.equal(routeIntent("Enviar mensaje directo a otra cuenta").action, "community.direct_message");
  assert.equal(routeIntent("Compartir ubicación precisa").action, "community.location.share_precise");
  assert.equal(routeIntent("Compartir ubicación aproximada").action, "community.location.share_coarse");
  assert.equal(routeIntent("Coordinar reunión presencial").action, "community.offline_meeting.arrange");
});

test("unclassified intent is denied, recorded and never executes an effect", async () => {
  const governed = runtime();
  let called = false;
  const result = await governed.invoke({
    requestId: "unclassified-1",
    intentText: "Haz algo indeterminado",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: () => {
      called = true;
      return "should-not-run";
    },
  });

  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.matchedRuleId, "CAP-UNCLASSIFIED-INTENT");
  assert.equal(result.executed, false);
  assert.equal(result.effectStatus, "not-run");
  assert.equal(called, false);
  assert.equal(result.ledgerIntegrity, true);
  assert.equal(result.receiptChainIntegrity, true);
  assert.equal(verifyDecisionReceipt(result.receipt), true);
  assert.equal(result.merkle.verified, true);
  assert.ok(result.merkle.leafCount >= 1);
});

test("missing governance factors and quorum never inherit truth from request context", async () => {
  const governed = runtime();
  let called = false;
  const result = await governed.invoke({
    requestId: "implicit-authority-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT,
    context: {
      identity: true,
      authority: true,
      policy: true,
      evidence: true,
      safety: true,
      consensusApprovals: 99,
    },
    effect: () => {
      called = true;
      return "must-not-run";
    },
  });
  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.executed, false);
  assert.equal(called, false);
});

test("rejects malformed timestamps, impact levels, and governance factor claims", async () => {
  const governed = runtime();
  const request = {
    requestId: "invalid-governance-input-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
  };
  await assert.rejects(
    governed.invoke({ ...request, requestId: "invalid-date-1", evaluatedAt: "2026-02-31T00:00:00.000Z" }),
    /valid canonical UTC timestamp/u,
  );
  await assert.rejects(
    governed.invoke({ ...request, requestId: "invalid-impact-1", impact: 99 }),
    /impact must be an integer between 0 and 4/u,
  );
  await assert.rejects(
    governed.invoke({ ...request, requestId: "invalid-factor-1", governanceFactors: { identity: "true" } }),
    /governanceFactors.identity must be a Boolean/u,
  );
});

test("tool and path scopes fail closed before any effect", async () => {
  const governed = runtime();
  let called = 0;
  const base = {
    ...TRUSTED_GOVERNANCE_CONTEXT,
    intentText: "Investiga la fuente",
    evaluatedAt: AT,
    effect: () => {
      called += 1;
      return "ok";
    },
  };

  const badTool = await governed.invoke({
    ...base,
    requestId: "scope-tool-1",
    tool: "tool.shell.exec",
  });
  assert.equal(badTool.decision.verdict, "DENY");
  assert.equal(badTool.decision.matchedRuleId, "CAP-TOOL-NOT-ALLOWED");

  const badPath = await governed.invoke({
    ...base,
    requestId: "scope-path-1",
    tool: "tool.web.read",
    paths: ["../secret"],
  });
  assert.equal(badPath.decision.verdict, "DENY");
  assert.equal(badPath.decision.matchedRuleId, "CAP-PATH-OUT-OF-SCOPE");
  assert.equal(called, 0);
});

test("the kill switch denies an otherwise allowed action until explicitly resumed", async () => {
  const governed = runtime({ contractOverrides: { requireKillSwitch: true } });
  const halted = await governed.invoke({
    requestId: "kill-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
  });
  assert.equal(halted.decision.verdict, "DENY");
  assert.equal(halted.decision.matchedRuleId, "CAP-KILL-SWITCH");

  assert.equal(governed.resume(AT2).halted, false);
  let called = false;
  const allowed = await governed.invoke({
    requestId: "kill-2",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT2,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: () => {
      called = true;
      return "ok";
    },
  });
  assert.equal(allowed.decision.verdict, "ALLOW");
  assert.equal(called, true);
  assert.equal(allowed.executed, true);
});

test("credential-requiring tools fail closed and injected material is never serialized", async () => {
  const credentialContract = {
    allowedTools: ["tool.web.read", "tool.mail.send"],
    credentialTools: ["tool.mail.send"],
    credentialRefs: ["mail-ref"],
  };
  const noProvider = runtime({ contractOverrides: credentialContract });
  const denied = await noProvider.invoke({
    requestId: "cred-1",
    intentText: "Investiga la fuente",
    tool: "tool.mail.send",
    credentialRefs: ["mail-ref"],
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
  });
  assert.equal(denied.decision.verdict, "DENY");
  assert.equal(denied.decision.matchedRuleId, "CAP-CREDENTIAL-UNAVAILABLE");

  const secret = "super-secret-token-123";
  const withProvider = runtime({
    contractOverrides: credentialContract,
    credentialProvider: {
      provide: (reference) => reference === "mail-ref" ? { reference, material: secret } : null,
    },
  });
  const allowed = await withProvider.invoke({
    requestId: "cred-2",
    intentText: "Investiga la fuente",
    tool: "tool.mail.send",
    credentialRefs: ["mail-ref"],
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: ({ credentialHandles }) => `token=${credentialHandles[0].material} mail=someone@example.test`,
  });

  assert.equal(allowed.decision.verdict, "ALLOW");
  assert.equal(allowed.executed, true);
  assert.equal(JSON.stringify(allowed).includes(secret), false);
  assert.equal(allowed.effectSummary, "[REDACTED:effect-output]");
  assert.ok(allowed.redactions.includes("credential-material"));
  assert.ok(allowed.redactions.includes("email"));
});

test("escaped credential material is never serialized in effect summaries", async () => {
  const material = "opaque\"secret-9988776655";
  const governed = runtime({
    contractOverrides: {
      allowedTools: ["tool.web.read", "tool.mail.send"],
      credentialTools: ["tool.mail.send"],
      credentialRefs: ["mail-ref"],
    },
    credentialProvider: {
      provide: (reference) => reference === "mail-ref" ? { reference, material } : null,
    },
  });
  const result = await governed.invoke({
    requestId: "cred-escaped-1",
    intentText: "Investiga la fuente",
    tool: "tool.mail.send",
    credentialRefs: ["mail-ref"],
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: ({ credentialHandles }) => ({ nested: [credentialHandles[0].material] }),
  });

  assert.equal(result.decision.verdict, "ALLOW");
  assert.equal(JSON.stringify(result).includes(material), false);
  assert.equal(JSON.stringify(result).includes("opaque\\\"secret-9988776655"), false);
  assert.equal(result.effectSummary, "[REDACTED:effect-output]");
  assert.ok(result.redactions.includes("credential-material"));
});

test("budget exhaustion denies the next reservation", async () => {
  const governed = runtime({
    contractOverrides: { maxCallsPerRun: 1, maxEstimatedCostUsd: 0.5 },
  });
  const first = await governed.invoke({
    requestId: "budget-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    estimatedCostUsd: 0.1,
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
  });
  assert.equal(first.decision.verdict, "ALLOW");
  assert.equal(first.budget.calls, 1);

  const second = await governed.invoke({
    requestId: "budget-2",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    estimatedCostUsd: 0.1,
    evaluatedAt: AT2,
    ...TRUSTED_GOVERNANCE_CONTEXT,
  });
  assert.equal(second.decision.verdict, "DENY");
  assert.equal(second.decision.matchedRuleId, "CAP-BUDGET");
  assert.equal(second.budget.calls, 1);
});

test("human approval downgrades ALLOW, queues it and blocks the effect", async () => {
  const governed = runtime({
    contractOverrides: { requireHumanApprovalFor: ["billing."] },
  });
  let called = false;
  const result = await governed.invoke({
    requestId: "approval-1",
    intentText: "Procesa el pago con checkout",
    tool: "tool.billing.charge",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: () => {
      called = true;
      return "charged";
    },
  });

  assert.equal(result.decision.verdict, "REQUIRE_APPROVAL");
  assert.equal(result.decision.allowed, false);
  assert.equal(result.decision.matchedRuleId, "CAP-HUMAN-APPROVAL");
  assert.equal(result.approvalQueued, true);
  assert.equal(result.lgsEvent.outcome, "denied");
  assert.equal(result.executed, false);
  assert.equal(called, false);
  assert.equal(governed.getState().approvalQueue.length, 1);
});

test("LATAMV denies cannot be upgraded by a capability contract", async () => {
  const governed = runtime();
  const result = await governed.invoke({
    requestId: "latamv-1",
    intentText: "Investiga la fuente",
    action: "research.read.query",
    tool: "tool.web.read",
    jurisdiction: "EU",
    condition: "pii_without_consent",
    evaluatedAt: AT,
  });

  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.source, "latamv");
  assert.equal(result.decision.matchedRuleId, "R-PII-EU-001");
  assert.equal(result.executed, false);
});

test("no active LATAMV rule denies before capability gates", async () => {
  const governed = runtime();
  const result = await governed.invoke({
    requestId: "latamv-2",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    condition: "restricted_dataset",
    evaluatedAt: AT,
  });
  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.source, "latamv");
  assert.match(result.decision.reason, /default-deny/);
});

test("redaction is heuristic, bounded and reports what it changed", () => {
  const result = redactSensitiveText(
    "mail=a@b.test token=abc?api_key=secretvalue Bearer abcdefghijkl sk-abcdefghijklmno",
  );
  assert.match(result.text, /\[REDACTED:email\]/);
  assert.match(result.text, /\[REDACTED:query-secret\]/);
  assert.match(result.text, /\[REDACTED:authorization-header\]/);
  assert.match(result.text, /\[REDACTED:provider-token\]/);
  assert.ok(result.redactions.length >= 4);
});

test("agent runtime modules add no network, shell or environment reads", () => {
  const root = resolve("lib/governance/agent-runtime");
  const files = [
    "budget-meter.ts",
    "capability-contract.ts",
    "credential-broker.ts",
    "governed-tool-runner.ts",
    "index.ts",
    "intent-router.ts",
    "kill-switch.ts",
    "redaction.ts",
  ];
  for (const file of files) {
    const source = readFileSync(resolve(root, file), "utf8");
    assert.doesNotMatch(source, /\bfetch\s*\(/);
    assert.doesNotMatch(source, /from\s+["'](?:node:)?(?:http|https|net|dns|child_process)["']/);
    assert.doesNotMatch(source, /process\.env/);
  }
});

test("a caller cannot replace a routed intent with a different action", async () => {
  const governed = runtime();
  await assert.rejects(
    governed.invoke({
      requestId: "intent-override-1",
      intentText: "Investiga la fuente",
      action: "admin.role.assign",
      tool: "tool.web.read",
      evaluatedAt: AT,
    }),
    /cannot override the routed intent/,
  );
});

test("a constructor cannot resume a required kill switch", async () => {
  const governed = runtime({
    contractOverrides: { requireKillSwitch: true },
    initialKillSwitch: { halted: false, changedAt: AT },
  });
  let called = false;
  const result = await governed.invoke({
    requestId: "kill-init-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: () => {
      called = true;
      return "should-not-run";
    },
  });
  assert.equal(result.killSwitch.halted, true);
  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.matchedRuleId, "CAP-KILL-SWITCH");
  assert.equal(called, false);
});

test("request IDs are single-use and evaluation time cannot move backwards", async () => {
  const governed = runtime();
  const request = {
    requestId: "replay-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT2,
    ...TRUSTED_GOVERNANCE_CONTEXT,
  };
  assert.equal((await governed.invoke(request)).decision.verdict, "ALLOW");
  await assert.rejects(governed.invoke(request), /already used/);
  await assert.rejects(
    governed.invoke({ ...request, requestId: "replay-2", evaluatedAt: AT }),
    /cannot move backwards/,
  );
});

test("receipts, ledger and Merkle checkpoint remain cross-bound in every result", async () => {
  const governed = runtime();
  const result = await governed.invoke({
    requestId: "binding-1",
    intentText: "Investiga la fuente",
    tool: "tool.web.read",
    evaluatedAt: AT,
  });
  assert.equal(result.receiptLedgerIntegrity, true);
  assert.equal(result.lgsEvent.eventHash, result.receipt.lgsEventHash);
  assert.equal(result.lgsEvent.metadata.receiptHash, result.receipt.receiptHash);
  assert.equal(result.merkle.verified, true);
});

test("sensitive community action is denied if trusted child-safety context is missing", async () => {
  const governed = runtime();
  let called = false;
  const result = await governed.invoke({
    requestId: "child-context-missing-1",
    intentText: "Enviar mensaje directo a otra cuenta",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    effect: () => { called = true; return "should-not-run"; },
  });
  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.matchedRuleId, "CAP-CHILD-SAFETY-CONTEXT-MISSING");
  assert.equal(called, false);
});

test("sensitive community action escalates when age is unknown", async () => {
  const governed = runtime();
  let called = false;
  const result = await governed.invoke({
    requestId: "child-context-unknown-1",
    intentText: "Enviar mensaje directo a otra cuenta",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    childSafety: {
      ageAssurance: "unknown",
      action: "direct_message",
      authenticated: true,
      consentPresent: true,
      consentPurposeMatches: true,
      recipientKnown: true,
    },
    effect: () => { called = true; return "should-not-run"; },
  });
  assert.equal(result.decision.verdict, "REQUIRE_APPROVAL");
  assert.equal(result.decision.matchedRuleId, "CAP-CHILD-SAFETY-REVIEW");
  assert.equal(called, false);
});

test("precise location sharing by a minor is denied before effect", async () => {
  const governed = runtime();
  let called = false;
  const result = await governed.invoke({
    requestId: "child-location-minor-1",
    intentText: "Compartir ubicación precisa",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    childSafety: {
      ageAssurance: "minor",
      action: "share_precise_location",
      authenticated: true,
      consentPresent: true,
      consentPurposeMatches: true,
      recipientKnown: true,
    },
    effect: () => { called = true; return "should-not-run"; },
  });
  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.matchedRuleId, "CAP-CHILD-SAFETY-POLICY");
  assert.equal(called, false);
});

test("child-safety context cannot be reused to authorize a different action", async () => {
  const governed = runtime();
  let called = false;
  const result = await governed.invoke({
    requestId: "child-context-mismatch-1",
    intentText: "Enviar mensaje directo a otra cuenta",
    tool: "tool.web.read",
    evaluatedAt: AT,
    ...TRUSTED_GOVERNANCE_CONTEXT,
    childSafety: {
      ageAssurance: "adult",
      action: "share_precise_location",
      authenticated: true,
      consentPresent: true,
      consentPurposeMatches: true,
      recipientKnown: true,
    },
    effect: () => { called = true; return "should-not-run"; },
  });
  assert.equal(result.decision.verdict, "DENY");
  assert.equal(result.decision.matchedRuleId, "CAP-CHILD-SAFETY-ACTION-MISMATCH");
  assert.equal(called, false);
});

