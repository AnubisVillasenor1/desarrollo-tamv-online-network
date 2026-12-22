import test from "node:test";
import assert from "node:assert/strict";

import { evaluateChoice, evaluateNoul, evaluateScore } from "../lib/isabella/cognitive/decision-engine.ts";
import { validateImage } from "../lib/isabella/cognitive/image-validator.ts";
import { runCognitiveDecision } from "../lib/isabella/cognitive/engine.ts";

test("choice: rechaza probabilidades ausentes (sin fallback uniforme)", () => {
  const r = evaluateChoice({ options: ["a", "b"], probabilities: undefined });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.code, "CHOICE_PROBABILITIES_REQUIRED");
});

test("choice: rechaza longitud incompleta", () => {
  const r = evaluateChoice({ options: ["a", "b", "c"], probabilities: [0.2, 0.8] });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.code, "CHOICE_PROBABILITIES_LENGTH_MISMATCH");
});

test("noul: ausencia de evidencia != probabilidad cero", () => {
  const r = evaluateNoul({ hypothesis: "X", supportProbability: null, evidenceAbsent: true });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.status, "unknown");
  assert.equal(r.value.supportProbability, null);
  assert.equal(r.value.evidenceAbsent, true);
});

test("noul: evidencia presente con probabilidad cero es unsupported (no unknown)", () => {
  const r = evaluateNoul({ hypothesis: "X", supportProbability: 0, evidenceIds: ["ev-1"], evidenceAbsent: false });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.value.status, "unsupported");
  assert.equal(r.value.supportProbability, 0);
  assert.equal(r.value.evidenceAbsent, false);
});

test("score: exige exactamente N probabilidades", () => {
  const bad = evaluateScore({ labels: ["low", "mid", "high"], probabilities: [0.1, 0.9] });
  assert.equal(bad.ok, false);
  const ok = evaluateScore({ labels: ["low", "mid", "high"], probabilities: [0.1, 0.2, 0.7] });
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.equal(ok.value.topLabel, "high");
  assert.ok(ok.value.expectedScore > 0.7);
});

test("image validator: acepta PNG real y rechaza firma/MIME mismatch", () => {
  // minimal PNG header + bytes
  const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);
  const ok = validateImage({ bytes: png, declaredMime: "image/png" });
  assert.equal(ok.ok, true);
  if (!ok.ok) return;
  assert.match(ok.sha256, /^[a-f0-9]{64}$/);

  const bad = validateImage({ bytes: png, declaredMime: "image/jpeg" });
  assert.equal(bad.ok, false);
  if (bad.ok) return;
  assert.equal(bad.code, "IMAGE_SIGNATURE_MISMATCH");
});

test("image validator: rechaza base64 invalido y payload vacio", () => {
  assert.equal(validateImage({ base64: "!!!" }).ok, false);
  assert.equal(validateImage({}).ok, false);
});

test("runCognitiveDecision: fail-closed, no autoriza por output de modelo", async () => {
  const result = await runCognitiveDecision({
    intent: "clasificar",
    choice: { options: ["a", "b"], probabilities: [0.2, 0.8], evidenceIds: ["ev1"] },
  }, { now: () => new Date("2026-03-01T00:00:00.000Z") });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.record.authorization.authorized, false);
  assert.equal(result.record.choice?.selected, "b");
  assert.equal(result.record.provider, null); // no inference by default
});
