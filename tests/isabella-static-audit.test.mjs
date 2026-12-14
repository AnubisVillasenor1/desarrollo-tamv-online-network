import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { auditCodeWithAST, summarizeViolations } from "../lib/isabella/static-audit.ts";

test("clean code passes and exposes a deterministic SHA-256 of the source", () => {
  const source = "export function sum(a: number, b: number) { return a + b; }\n";
  const first = auditCodeWithAST(source);
  const second = auditCodeWithAST(source);
  assert.equal(first.verdict, "PASS");
  assert.deepEqual(first.violations, []);
  assert.equal(first.skill, "tamv-static-audit");
  assert.equal(first.sourceHash, createHash("sha256").update(source, "utf8").digest("hex"));
  assert.equal(first.sourceHash, second.sourceHash);
  assert.match(first.footer, /TAMV ONLINE NETWORK/u);
  assert.equal(summarizeViolations(first), "sin hallazgos estáticos");
});

test("eval and Function calls are rejected as unsafe dynamic execution", () => {
  const source = [
    "export function run(code: string) {",
    "  eval(code);",
    "  const build = new Function('return 1');",
    "  Function('return 2')();",
    "  globalThis.eval(code);",
    "  return build();",
    "}",
  ].join("\n");
  const report = auditCodeWithAST(source);
  assert.equal(report.verdict, "REJECT");
  const rules = report.violations.map((violation) => violation.ruleId);
  assert.equal(rules.length, 4);
  assert.ok(rules.every((rule) => rule === "NO_UNSAFE_DYNAMIC_EXEC"));
  assert.deepEqual(
    report.violations.map((violation) => violation.line),
    [2, 3, 4, 5],
  );
});

test("string bodies passed to timers are rejected as dynamic execution", () => {
  const report = auditCodeWithAST("setTimeout('alert(1)', 10);\nsetInterval(`tick()`, 10);\n");
  assert.equal(report.verdict, "REJECT");
  assert.equal(report.violations.length, 2);
  assert.ok(report.violations.every((violation) => violation.ruleId === "NO_UNSAFE_DYNAMIC_EXEC"));
  assert.ok(report.violations.every((violation) => violation.severity === "CRITICAL_FAIL"));
});

test("Math.random inside an audio/FFT context is rejected, outside it is allowed", () => {
  const fake = [
    "export function drawSpectrum() {",
    "  const waveform = new Float32Array(128).map(() => Math.random() * -100);",
    "  return waveform;",
    "}",
  ].join("\n");
  const fakeReport = auditCodeWithAST(fake);
  assert.equal(fakeReport.verdict, "REJECT");
  assert.equal(fakeReport.violations[0].ruleId, "NO_FAKE_AUDIO_SIM");

  const real = "export function salt() { return Math.random(); }\n";
  assert.equal(auditCodeWithAST(real).verdict, "PASS");
});

test("economic lock identifiers are rejected, including property accesses", () => {
  const source = [
    "export function applyPolicy(wallet: { lockWallet: () => void }, funds: unknown) {",
    "  wallet.lockWallet();",
    "  blockEconomic(funds);",
    "  const freezeUserAssets = true;",
    "  retainCreatorFunds(funds);",
    "  return puntos_900;",
    "}",
  ].join("\n");
  const report = auditCodeWithAST(source);
  assert.equal(report.verdict, "REJECT");
  const names = report.violations.map((violation) => violation.ruleId);
  assert.ok(names.every((rule) => rule === "NO_ECONOMIC_LOCK"));
  assert.ok(report.violations.length >= 5);
});

test("snippets stay single-line and bounded, and columns are 1-based", () => {
  const report = auditCodeWithAST("const x = 1;   eval(\n  '1 + 1'\n);\n");
  assert.equal(report.violations.length, 1);
  const [violation] = report.violations;
  assert.equal(violation.line, 1);
  assert.equal(violation.column, 16);
  assert.doesNotMatch(violation.snippet, /\n/u);
  assert.ok(violation.snippet.length <= 120);
  assert.equal(summarizeViolations(report), "NO_UNSAFE_DYNAMIC_EXEC@1:16");
});

test("auditing never executes the inspected code", () => {
  const source = "globalThis.__tamv_audit_side_effect = 1;\n";
  const report = auditCodeWithAST(source);
  assert.equal(report.verdict, "PASS");
  assert.equal(globalThis.__tamv_audit_side_effect, undefined);
});

test("invalid TypeScript still produces a report instead of throwing", () => {
  const report = auditCodeWithAST("function broken( { const = ;\n");
  assert.equal(report.skill, "tamv-static-audit");
  assert.match(report.sourceHash, /^[a-f0-9]{64}$/);
  assert.ok(report.verdict === "PASS" || report.verdict === "REJECT");
});
