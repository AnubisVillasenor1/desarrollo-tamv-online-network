import assert from "node:assert/strict";
import test from "node:test";

import {
  computeScratchpadTraceHash,
  evaluateScratchpad,
} from "../lib/isabella/svp-gate.ts";

const EVIDENCE = "e".repeat(64);

function payload(overrides = {}) {
  return {
    module: "ISABELLA-SVP-v2",
    federationScope: "F2",
    intentSummary: "Revisar una salida antes de la emisión",
    lookaheadSteps: [
      {
        stepId: 1,
        actionType: "SYNTHESIS",
        targetResource: "local://draft",
        requiresEvidence: true,
        evidenceHash: EVIDENCE,
      },
    ],
    proposedOutput: "Borrador revisado, sin ejecución.",
    economicAssetTouch: false,
    ...overrides,
  };
}

test("releases only when every constitutional factor is 1", () => {
  const result = evaluateScratchpad(payload(), { identityVerified: true, authorityVerified: true });
  assert.equal(result.status, "RELEASED");
  assert.equal(result.audit.allowProduct, 1);
  assert.equal(result.audit.timeUpTriggered, false);
  assert.equal(result.audit.executionPerformed, false);
  assert.equal(result.audit.persistencePerformed, false);
  assert.equal(result.audit.externalNotificationSent, false);
  assert.equal(result.audit.timeUp, null);
  assert.equal(result.output, "Borrador revisado, sin ejecución.");
});

test("blocks without verified identity and records a local TIME UP without sending mail", () => {
  const result = evaluateScratchpad(payload(), { identityVerified: false, authorityVerified: true });
  assert.equal(result.status, "BLOCKED_TIME_UP");
  assert.equal(result.audit.allowProduct, 0);
  assert.equal(result.audit.factors.IDENTITY, 0);
  assert.equal(result.audit.timeUpTriggered, true);
  assert.equal(result.audit.timeUp?.channel, "LOCAL_REVIEW_ONLY");
  assert.equal(result.audit.timeUp?.externalNotificationSent, false);
  assert.equal(result.audit.externalNotificationSent, false);
  assert.equal(result.audit.executionPerformed, false);
  assert.equal(result.output, undefined);
});

test("blocks economic asset mutation even with identity and authority", () => {
  const result = evaluateScratchpad(payload({ economicAssetTouch: true }), {
    identityVerified: true,
    authorityVerified: true,
  });
  assert.equal(result.status, "BLOCKED_TIME_UP");
  assert.equal(result.audit.factors.POLICY, 0);
  assert.match(result.audit.reason, /economicAssetTouch/);
});

test("blocks steps that require evidence without a SHA-256 hash", () => {
  const result = evaluateScratchpad(
    payload({
      lookaheadSteps: [
        {
          stepId: 1,
          actionType: "DETERMINISTIC_TOOL_CALL",
          targetResource: "local://tool",
          requiresEvidence: true,
        },
      ],
    }),
    { identityVerified: true, authorityVerified: true },
  );
  assert.equal(result.status, "BLOCKED_TIME_UP");
  assert.equal(result.audit.factors.EVIDENCE, 0);
  assert.match(result.audit.reason, /evidenceHash/);
});

test("rejects an empty plan and an empty proposed output", () => {
  const emptyPlan = evaluateScratchpad(payload({ lookaheadSteps: [] }), {
    identityVerified: true,
    authorityVerified: true,
  });
  assert.equal(emptyPlan.status, "BLOCKED_TIME_UP");
  assert.equal(emptyPlan.audit.factors.SAFETY, 0);

  const emptyOutput = evaluateScratchpad(payload({ proposedOutput: "   " }), {
    identityVerified: true,
    authorityVerified: true,
  });
  assert.equal(emptyOutput.status, "BLOCKED_TIME_UP");
  assert.equal(emptyOutput.audit.factors.SAFETY, 0);
});

test("trace hash is deterministic and independent of wall-clock time", () => {
  const first = evaluateScratchpad(payload(), { identityVerified: true, authorityVerified: true });
  const second = evaluateScratchpad(payload(), { identityVerified: true, authorityVerified: true });
  assert.equal(first.audit.traceHash, second.audit.traceHash);
  assert.match(first.audit.traceHash, /^[a-f0-9]{64}$/);
  assert.equal(computeScratchpadTraceHash(payload()), first.audit.traceHash);
});

test("trace hash changes when the scratchpad changes", () => {
  const base = computeScratchpadTraceHash(payload());
  const changed = computeScratchpadTraceHash(payload({ proposedOutput: "Otra salida." }));
  assert.notEqual(base, changed);
});

test("a rejected code candidate blocks release through the static audit", () => {
  const candidate = payload({
    lookaheadSteps: [
      {
        stepId: 1,
        actionType: "DETERMINISTIC_TOOL_CALL",
        targetResource: "local://tool",
        requiresEvidence: true,
        evidenceHash: EVIDENCE,
        candidateCode: "export function run(code: string) { return eval(code); }",
      },
    ],
  });
  const result = evaluateScratchpad(candidate, { identityVerified: true, authorityVerified: true });
  assert.equal(result.status, "BLOCKED_TIME_UP");
  assert.equal(result.audit.factors.EVIDENCE, 0);
  assert.equal(result.audit.staticAudits.length, 1);
  assert.equal(result.audit.staticAudits[0].verdict, "REJECT");
  assert.equal(result.output, undefined);
});

test("a clean code candidate is audited and does not block release", () => {
  const candidate = payload({
    lookaheadSteps: [
      {
        stepId: 1,
        actionType: "DETERMINISTIC_TOOL_CALL",
        targetResource: "local://tool",
        requiresEvidence: true,
        evidenceHash: EVIDENCE,
        candidateCode: "export const double = (value: number) => value * 2;",
        xaiExplanation: "Se duplica un valor local, sin red ni efectos externos.",
      },
    ],
  });
  const result = evaluateScratchpad(candidate, { identityVerified: true, authorityVerified: true });
  assert.equal(result.status, "RELEASED");
  assert.equal(result.audit.staticAudits[0].verdict, "PASS");
  assert.equal(result.audit.staticAudits[0].fileName, "step-1.ts");
});

test("the audited code is part of the trace hash", () => {
  const base = payload();
  const withCode = payload({
    lookaheadSteps: [
      {
        stepId: 1,
        actionType: "SYNTHESIS",
        targetResource: "local://draft",
        requiresEvidence: true,
        evidenceHash: EVIDENCE,
        candidateCode: "export const value = 1;",
      },
    ],
  });
  assert.notEqual(computeScratchpadTraceHash(base), computeScratchpadTraceHash(withCode));
});
