import test from "node:test";
import assert from "node:assert/strict";
import {
  auditIsabellaSource,
  evaluateIsabellaCeroV3,
} from "../lib/isabella/cero-v3-evaluator.ts";

function request(overrides = {}) {
  return {
    intent: "Review a local calculation",
    domain: "DIGITAL_AI",
    sourceCode: "const answer = 42;",
    dataSummary: "Synthetic test summary",
    knowledgeReferences: ["spec:local-policy"],
    xaiRationale: "Static review only; this result cannot authorize execution.",
    ...overrides,
  };
}

test("clean digital code remains review-only without trusted identity or authority", () => {
  const result = evaluateIsabellaCeroV3(request());
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.equal(result.decision, "REVIEW");
  assert.equal(result.allowProduct, 0);
  assert.equal(result.factors.identity, false);
  assert.equal(result.factors.authority, false);
  assert.equal(result.authorizationPerformed, false);
  assert.equal(result.executionPerformed, false);
  assert.equal(result.persistencePerformed, false);
  assert.equal(result.timeUp.triggered, false);
  assert.equal(result.timeUp.externalNotificationSent, false);
});

test("AST blocks dynamic code execution", () => {
  const result = evaluateIsabellaCeroV3(request({ sourceCode: "eval(userInput);" }));
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.timeUp.triggered, true);
  assert.equal(result.timeUp.channel, "LOCAL_REVIEW_ONLY");
  assert.equal(result.timeUp.externalNotificationSent, false);
  assert.ok(result.findings.some((finding) => finding.ruleId === "DYNAMIC_EXECUTION"));
});

test("AST blocks protected economic mutation calls", () => {
  const result = evaluateIsabellaCeroV3(request({ sourceCode: "freezeUserAssets(accountId);" }));
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.factors.policy, false);
  assert.ok(result.findings.some((finding) => finding.ruleId === "ECONOMIC_ASSET_MUTATION"));
});

test("AST flags synthetic audio values for review", () => {
  const findings = auditIsabellaSource(
    "function analyzeSpectrum() { return Math.random(); }",
    "DIGITAL_AI",
  );
  assert.ok(findings.some((finding) => finding.ruleId === "SYNTHETIC_AUDIO_SIGNAL"));
});

test("network egress stays review-only and is not called by the evaluator", () => {
  const result = evaluateIsabellaCeroV3(request({ sourceCode: "fetch('https://example.invalid');" }));
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.equal(result.factors.safety, false);
  assert.ok(result.findings.some((finding) => finding.ruleId === "UNDECLARED_EGRESS"));
  assert.equal(result.executionPerformed, false);
});

test("physical AI domains require an unattached interlock and human review", () => {
  const result = evaluateIsabellaCeroV3(request({ domain: "DISTRIBUTED_PAI" }));
  assert.equal(result.status, "REVIEW_REQUIRED");
  assert.equal(result.factors.safety, false);
  assert.equal(result.physicalInterlock, "NOT_CONNECTED");
});

test("DIKW references and data are explicitly unverified declarations", () => {
  const result = evaluateIsabellaCeroV3(request());
  assert.equal(result.dikw.information, "DECLARED_NOT_VERIFIED");
  assert.equal(result.dikw.knowledge, "DECLARED_NOT_VERIFIED");
  assert.match(result.dikw.dataSha256, /^[a-f0-9]{64}$/);
});

test("malformed TypeScript is blocked with a source location", () => {
  const result = evaluateIsabellaCeroV3(request({ sourceCode: "function {" }));
  assert.equal(result.status, "BLOCKED");
  assert.ok(result.findings.some((finding) => finding.ruleId === "PARSE_ERROR"));
  assert.ok(result.findings.every((finding) => finding.line >= 1 && finding.column >= 1));
});

test("source digest is deterministic and does not include wall-clock time", () => {
  const first = evaluateIsabellaCeroV3(request());
  const second = evaluateIsabellaCeroV3(request());
  assert.equal(first.sourceSha256, second.sourceSha256);
});

test("source length is bounded before AST traversal", () => {
  assert.throws(
    () => auditIsabellaSource("a".repeat(20_001), "DIGITAL_AI"),
    /must not exceed/,
  );
});
