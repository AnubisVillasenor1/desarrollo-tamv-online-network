import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { answerQuestion, citableUnits, stem } from "../lib/isabella/answer.ts";
import { createReadOnlyRateLimitEnforcer } from "../lib/rate-limit/read-only.ts";

const corpus = JSON.parse(readFileSync(new URL("../data/isabella/corpus.json", import.meta.url), "utf8"));
const ask = (question, previous) => answerQuestion(corpus, question, previous);

test("answers common questions with the right source and cites every statement", () => {
  const expected = [
    ["¿Qué es TAMV?", "docs/community/preguntas-frecuentes.md", /plataforma web abierta/],
    ["Reglas del foro", "docs/community/preguntas-frecuentes.md", /sin acoso/],
    ["¿Quién puede silenciar en el foro?", "docs/community/foro-tamv.md", /silenciar requiere admin o editor/],
    ["¿Qué es Nanolize?", "docs/isabella/nanolize.md", /sin cambiar lo que hace/],
    ["¿Cómo reporto una vulnerabilidad?", "docs/community/preguntas-frecuentes.md", /Report a vulnerability/],
  ];
  for (const [question, path, content] of expected) {
    const result = ask(question);
    assert.equal(result.intent, "knowledge", question);
    assert.equal(result.sources[0].path, path, question);
    assert.match(result.answer, content, question);
    for (const statement of result.statements) {
      assert.ok(result.sources.some((source) => source.ref === statement.ref), question);
    }
  }
});

test("every quoted statement exists in the cited document", () => {
  const strip = (value) => value.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*`|]+|__|^[-+>]\s|\d+\.\s/gm, " ").replace(/\s+/g, "");
  const result = ask("¿Quién fundó TAMV?");
  for (const statement of result.statements) {
    const source = result.sources.find((item) => item.ref === statement.ref);
    // El corpus troceado guarda una sección por documento: hay que comparar con
    // la sección citada, no con la primera del mismo archivo.
    const document = corpus.documents.find((item) => item.path === source.path
      && item.title.replace(/[*`]+/gu, "").trim() === source.section)
      ?? corpus.documents.find((item) => item.path === source.path);
    assert.ok(document, source.path);
    assert.ok(strip(document.text).includes(strip(statement.text).slice(0, 60)), statement.text);
  }
});

test("declines instead of inventing when the corpus has no evidence", () => {
  for (const question of ["¿Cuál es la capital de Francia?", "receta de pastel de chocolate", "precio del bitcoin hoy"]) {
    const result = ask(question);
    assert.equal(result.intent, "no_evidence", question);
    assert.equal(result.sources.length, 0, question);
    assert.ok(result.gaps.length > 0, question);
  }
});

test("handles greetings, capability questions, follow-ups and secrets", () => {
  assert.equal(ask("Hola").intent, "greeting");
  assert.equal(ask("¿Quién eres?").intent, "identity");
  assert.match(ask("¿Qué puedes hacer?").answer, /No implementadas \(\d+\)/);
  assert.equal(ask("¿y quién puede?", "silenciar en el foro").intent, "knowledge");
  const secret = ask(`mi clave es ghp_${"a".repeat(36)}`);
  assert.equal(secret.intent, "secret_refused");
  assert.doesNotMatch(secret.answer, /ghp_/);
});

test("stemming and citable units cover Spanish forms, lists and tables", () => {
  assert.equal(stem("silenciar"), stem("silenciado"));
  assert.equal(stem("reglas"), stem("regla"));
  const units = citableUnits("| A | B |\n| --- | --- |\n| Primera columna | segunda columna larga |\n\n- Un elemento de lista suficientemente largo.");
  assert.deepEqual(units, ["Primera columna — segunda columna larga", "Un elemento de lista suficientemente largo."]);
});

test("read-only limiter stays available when the shared counter fails, and still limits", async () => {
  const unavailable = async () => new Response(null, { status: 503 });
  const enforce = createReadOnlyRateLimitEnforcer(unavailable);
  const policy = { scope: "t", limit: 2, windowMs: 60_000 };
  assert.equal(await enforce(undefined, policy), null);
  assert.equal(await enforce(undefined, policy), null);
  assert.equal((await enforce(undefined, policy)).status, 429);
});

test("public ask route is same-origin, bounded, strict and needs no session or provider", () => {
  const route = readFileSync(new URL("../app/api/isabella/ask/route.ts", import.meta.url), "utf8");
  assert.match(route, /isSameOriginRequest\(request\)/);
  assert.match(route, /readJsonBody\(request, 8_192\)/);
  assert.match(route, /\.strict\(\)/);
  assert.doesNotMatch(route, /getSession|DEEPSEEK/);
});
