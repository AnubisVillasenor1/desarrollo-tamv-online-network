import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { getHcuSpecSnapshot, lintHcuText, replayHcuRequest, validateEvidenceOrder } from "../lib/hcu/governance-spec.ts";
import { checkPipelineInvariants } from "../lib/hcu/pipeline-spec.ts";

const read = (p) => readFileSync(resolve(process.cwd(), p), "utf8");

test("HCU pipeline spec declares L13 before L14 and external effect only at L14", () => {
  const spec = getHcuSpecSnapshot();
  assert.equal(spec.pipeline.layers.length, 14);
  assert.deepEqual(spec.pipeline.violations, []);
  assert.deepEqual(checkPipelineInvariants(), []);
  const l13 = spec.pipeline.layers.find((l) => l.id === "L13");
  const l14 = spec.pipeline.layers.find((l) => l.id === "L14");
  assert.equal(l13?.externalEffect, false);
  assert.equal(l14?.externalEffect, true);
  assert.equal(l14?.requiresDurableReceipt, true);
  assert.ok((l13?.order ?? 99) < (l14?.order ?? 0));
  assert.equal(spec.status, "proposal-to-ratify");
});

test("HCU claims lint is deterministic and fail-closed on absolute claims", () => {
  const result = lintHcuText("Este sistema garantiza cero riesgo y es 100% seguro.");
  assert.equal(result.verdict, "DENY");
  assert.ok(result.summary.block >= 1);
  assert.ok(result.summary.warn >= 1);
  const rules = result.findings.map((f) => f.rule);
  assert.ok(rules.includes("S-01-cero-absoluto"));
  assert.ok(rules.includes("S-09-garantiza"));

  const clean = lintHcuText("Modelo exploratorio; requiere validacion independiente.");
  assert.equal(clean.verdict, "ALLOW");
  assert.equal(clean.summary.total, 0);
});

test("HCU replay rejects invalid transitions and missing pre-receipt before effect", () => {
  const ok = replayHcuRequest(["RECEIVED", "AUTHORIZED", "CLAIMED", "SUCCEEDED"]);
  assert.equal(ok.ok, true);
  assert.equal(ok.terminal, true);

  const bad = replayHcuRequest(["RECEIVED", "SUCCEEDED"]);
  assert.equal(bad.ok, false);

  const evidence = validateEvidenceOrder([{ kind: "EFFECT" }]);
  assert.equal(evidence.ok, false);
  assert.ok(evidence.violations.some((v) => v.rule === "pre-recibo-antes-del-efecto"));

  const good = validateEvidenceOrder([{ kind: "PRE_RECEIPT" }, { kind: "CLAIM" }, { kind: "EFFECT" }, { kind: "RESULT_RECEIPT" }]);
  assert.equal(good.ok, true);
});

test("HCU governance routes are compute-only and guarded", () => {
  const spec = read("app/api/v1/hcu/spec/route.ts");
  assert.match(spec, /export async function GET/);
  assert.match(spec, /getHcuSpecSnapshot/);
  assert.doesNotMatch(spec, /db\.|insert|update|delete|fetch\(/i);

  const lint = read("app/api/v1/hcu/lint/route.ts");
  assert.match(lint, /isSameOriginRequest/);
  assert.match(lint, /enforceReadOnlyRateLimit/);
  assert.match(lint, /readJsonBody/);
  assert.match(lint, /HCU_LIMITS\.maxBodyBytes/);
  assert.doesNotMatch(lint, /db\.|insert|update|delete|fetch\(/i);

  const replay = read("app/api/v1/hcu/replay/route.ts");
  assert.match(replay, /isSameOriginRequest/);
  assert.match(replay, /validateEvidenceOrder/);
  assert.doesNotMatch(replay, /db\.|insert|update|delete|fetch\(/i);
});
