import test from "node:test";
import assert from "node:assert/strict";
import { evaluateChoice, evaluateScore } from "../lib/isabella/cognitive/decision-engine.ts";
import { runCognitiveDecision, verifyDecisionRecord } from "../lib/isabella/cognitive/engine.ts";
import { LlamaDecisionProvider } from "../lib/isabella/cognitive/llama-provider.ts";
import { ProviderRegistry } from "../lib/isabella/cognitive/provider.ts";

const registryWith = (context, timeoutMs = 100) => {
  const registry = new ProviderRegistry();
  registry.register(new LlamaDecisionProvider(context, "sha256:test", timeoutMs));
  return registry;
};
const ask = {
  intent: "clasificar el ticket",
  text: "El pago se cobró dos veces.",
  choice: { options: ["cobros", "soporte"] },
  noul: { hypothesis: "Hay un cobro duplicado", supportProbability: null },
  score: { labels: ["baja", "media", "alta"] },
};

test("choice: empate en el máximo no selecciona primera opción", () => {
  assert.equal(evaluateChoice({ options: ["aprobar", "rechazar"], probabilities: [0.5, 0.5] }).code, "CHOICE_TIE");
});
test("choice/score: suma fuera de tolerancia se rechaza", () => {
  assert.equal(evaluateChoice({ options: ["a", "b"], probabilities: [0.9, 0.9] }).code, "CHOICE_PROBABILITIES_INVALID");
  assert.equal(evaluateScore({ labels: ["a", "b"], probabilities: [0.1, 0.1] }).code, "SCORE_PROBABILITIES_INVALID");
});
test("contrato rechaza duplicados, escala unitaria, requestId inválido y petición vacía", async () => {
  for (const input of [
    { intent: "i", choice: { options: ["a", "a"], probabilities: [0.4, 0.6] } },
    { intent: "i", score: { labels: ["x"], probabilities: [1] } },
    { intent: "i", requestId: "con espacio", noul: { hypothesis: "h" } },
    { intent: "i" },
  ]) assert.equal((await runCognitiveDecision(input)).ok, false);
});
test("hash canónico verifica al reordenar claves y detecta cambios", async () => {
  const r = await runCognitiveDecision({ intent: "i", choice: { options: ["a", "b"], probabilities: [0.2, 0.8] } });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  const reorder = v => Array.isArray(v) ? v.map(reorder) : v && typeof v === "object"
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, reorder(v[k])])) : v;
  assert.equal(verifyDecisionRecord(reorder(r.record)), true);
  assert.equal(verifyDecisionRecord({ ...r.record, intent: "otro" }), false);
});
test("probabilidades inferidas llegan a decisión y se marcan como salida de modelo", async () => {
  const context = { decide: async () => ({
    choice: { type: "choice", probabilities: { o0: 0.9, o1: 0.1 } },
    noul: { type: "noul", value: 0.8 },
    score: { type: "score", probabilities: [0.1, 0.2, 0.7] },
  }) };
  const r = await runCognitiveDecision(ask, { registry: registryWith(context), allowInference: true });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.record.errors, []);
  assert.equal(r.record.choice?.selected, "cobros");
  assert.equal(r.record.noul?.supportProbability, 0.8);
  assert.equal(r.record.noul?.status, "unknown");
  assert.equal(r.record.score?.topLabel, "alta");
  assert.deepEqual(r.record.sources, { choice: "model", noul: "model", score: "model" });
  assert.equal(r.record.authorization.authorized, false);
});
test("proveedor: respuesta incompleta, timeout y errores no filtran mensajes", async () => {
  const cases = [
    [{ decide: async () => ({}) }, "INFERENCE_INCOMPLETE"],
    [{ decide: () => new Promise(() => {}) }, "INFERENCE_TIMEOUT"],
    [{ decide: async () => { throw new Error("/srv/privado/modelo.gguf falló"); } }, "INFERENCE_FAILED"],
  ];
  for (const [context, code] of cases) {
    const r = await runCognitiveDecision(ask, { registry: registryWith(context, 20), allowInference: true });
    assert.equal(r.ok, true);
    if (!r.ok) continue;
    assert.equal(r.record.errors[0], code);
    assert.ok(!JSON.stringify(r.record).includes("privado"));
    assert.equal(r.record.choice, null);
  }
});
test("sin inferencia, probabilidades ausentes siguen fallando", async () => {
  const r = await runCognitiveDecision(ask);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.ok(r.record.errors.includes("choice:CHOICE_PROBABILITIES_REQUIRED"));
  assert.ok(r.record.errors.includes("score:SCORE_PROBABILITIES_REQUIRED"));
});

test("evidence references are preserved in the hashed decision record", async () => {
  const r = await runCognitiveDecision({
    intent: "validar evidencia",
    choice: { options: ["a", "b"], probabilities: [0.7, 0.3], evidenceIds: ["doc:alpha", "doc:beta"] },
  });
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.record.evidenceRefs, ["doc:alpha", "doc:beta"]);
  assert.equal(verifyDecisionRecord(r.record), true);
  assert.equal(verifyDecisionRecord({ ...r.record, evidenceRefs: ["doc:fake"] }), false);
});
