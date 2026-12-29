import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  generateWithLocalLm,
  isLocalLmModel,
  localLmStatus,
  perplexity,
  trainLocalLm,
} from "../lib/isabella/lm/char-lm.ts";

const corpus = [
  { path: "a.md", text: "TAMV es una red de evidencia verificable. La evidencia se registra con digest SHA-256." },
  { path: "b.md", text: "Isabella responde con fuentes verificables y gobernanza fail-closed." },
  { path: "c.md", text: "La red de evidencia verificable conecta comunidad, memoria y gobernanza." },
];

test("entrena un modelo válido, reproducible y que generaliza mejor que el azar", () => {
  const first = trainLocalLm(corpus);
  const second = trainLocalLm([...corpus].reverse());
  assert.equal(isLocalLmModel(first), true);
  assert.equal(first.schema, "tamv.isabella.lm.v1");
  assert.equal(first.corpusSha256, second.corpusSha256);
  assert.deepEqual(first.vocab, second.vocab);
  assert.ok(first.vocab.includes("e"));
  assert.ok(perplexity(first, "evidencia verificable") < first.vocab.length / 2);
});

test("un corpus vacío falla cerrado", () => {
  assert.throws(() => trainLocalLm([{ text: "   " }]), /LOCAL_LM_EMPTY_CORPUS/);
});

test("la generación es determinista con la misma semilla y respeta el límite", () => {
  const model = trainLocalLm(corpus);
  const a = generateWithLocalLm(model, "evidencia ", { maxChars: 40, seed: 7, temperature: 0.5 });
  const b = generateWithLocalLm(model, "evidencia ", { maxChars: 40, seed: 7, temperature: 0.5 });
  const c = generateWithLocalLm(model, "evidencia ", { maxChars: 40, seed: 8, temperature: 0.5 });
  assert.equal(a.text, b.text);
  assert.notEqual(a.text, c.text);
  assert.ok(a.text.startsWith("evidencia "));
  assert.ok(a.text.length - "evidencia ".length <= 40);
  assert.equal(a.model.corpusSha256, model.corpusSha256);
});

test("el artefacto versionado carga, es válido y declara su alcance honesto", () => {
  const artifact = JSON.parse(readFileSync("data/isabella/lm/model.json", "utf8"));
  assert.equal(isLocalLmModel(artifact), true);
  assert.ok(artifact.vocab.length > 50);
  assert.ok(artifact.trainingChars > 100_000);
  const status = localLmStatus(artifact);
  assert.match(status.note, /no es un LLM fundacional/);
  const generated = generateWithLocalLm(artifact, "TAMV ", { maxChars: 32, seed: 1 });
  assert.ok(generated.text.length > "TAMV ".length);
});
