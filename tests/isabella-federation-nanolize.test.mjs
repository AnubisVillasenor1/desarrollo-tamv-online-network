import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { assessOperation, federationMap } from "../lib/isabella/federation.ts";
import { analyzeCandidate, freezeSpec, judge, verdictMatches, viewFor } from "../lib/nanolize/harness.ts";
import { searchCorpus } from "../lib/isabella/orion.ts";
import { handleIsabellaRequest } from "../lib/isabella/api.ts";
import { createDefaultRegistry } from "../lib/skills/index.ts";
import { buildCorpus } from "../scripts/build-isabella-corpus.mjs";
import { nanolize } from "../scripts/nanolize.mjs";

const root = new URL("../", import.meta.url);
const action = { skillId: "skill.orion", action: "search", target: "corpus", dataClasses: ["public"], reversible: true, humanApproved: false, territorialImpact: "low", riskLevel: "low" };
const operation = { action, impact: 1, benefit: 3, cost: 1, probability: 0.2 };
const now = new Date("2026-12-10T12:00:00Z");

test("las veinte capacidades citan evidencia que existe", () => {
  const map = federationMap();
  const all = map.federations.flatMap((federation) => federation.capabilities);
  assert.equal(all.length, 20);
  assert.equal(map.summary.implemented + map.summary.partial + map.summary.notImplemented, 20);
  for (const capability of all) {
    for (const path of capability.evidence) assert.ok(existsSync(new URL(path, root)), `${capability.id}: ${path}`);
  }
});

test("una operación inocua se permite, queda encadenada y no se ejecuta", () => {
  const result = assessOperation(operation, now);
  assert.equal(result.verdict, "permit");
  assert.equal(result.stages.at(-1).outcome, "no_ejecutada");
  assert.equal(result.auditHash, assessOperation(operation, now).auditHash);
  assert.notEqual(result.auditHash, assessOperation({ ...operation, impact: 2 }, now).auditHash);
});

test("el riesgo declarado no rebaja el calculado", () => {
  const result = assessOperation({ ...operation, impact: 5, probability: 1 }, now);
  assert.equal(result.scores.riskLevel, "critical");
  assert.notEqual(result.verdict, "permit");
});

test("entradas inválidas, skills desconocidas y credenciales se bloquean", () => {
  assert.equal(assessOperation(null, now).verdict, "block");
  assert.equal(assessOperation({ ...operation, impact: 9 }, now).verdict, "block");
  assert.equal(assessOperation({ ...operation, action: { ...action, skillId: "skill.shell" } }, now).verdict, "block");
  const leaked = assessOperation({ ...operation, description: "usar postgresql://usuario:clave@host/db" }, now);
  assert.equal(leaked.verdict, "block");
  assert.doesNotMatch(JSON.stringify(leaked), /clave@host/);
});

const baselineSource = "export function doble(value) {\n  const result = value + value;\n  return result;\n}\n";
const candidateSource = "export const doble = (v) => v * 2;\n";
const cases = [1, 2, 3].map((value) => ({ id: `c${value}`, args: [value], expected: { ok: true, value: value * 2 } }));
const spec = freezeSpec({ task: "duplicar", exportName: "doble", baselineSource, cases });
const outcomes = Object.fromEntries(cases.map((item) => [item.id, item.expected]));

test("Nanolize ata el veredicto al contenido y distingue fallos", () => {
  const verdict = judge({ spec, baselineSource, candidateSource, outcomes });
  assert.equal(verdict.status, "succeeded");
  assert.equal(verdictMatches(verdict, candidateSource), true);
  assert.equal(verdictMatches(verdict, `${candidateSource} `), false);
  assert.equal(judge({ spec, baselineSource, candidateSource, outcomes: { ...outcomes, c2: { ok: true, value: 5 } } }).status, "delivered_with_failures");
  assert.equal(judge({ spec, baselineSource, candidateSource: `import "node:fs";\n${candidateSource}`, outcomes }).status, "completed_with_gaps");
  assert.throws(() => judge({ spec: { ...spec, task: "otra" }, baselineSource, candidateSource, outcomes }));
  assert.throws(() => judge({ spec, baselineSource: `${baselineSource} `, candidateSource, outcomes }));
});

test("cortafuegos por rol y señales de capacidades nuevas", () => {
  const bundle = { spec, baselineSource, candidateSource };
  assert.equal("cases" in viewFor("author", bundle), false);
  assert.doesNotMatch(JSON.stringify(viewFor("test_designer", bundle)), /v \* 2/);
  assert.doesNotMatch(JSON.stringify(viewFor("controller", bundle)), /doble|expected/);
  assert.deepEqual(analyzeCandidate(baselineSource, "fetch('x'); process.env.A").addedCapabilities, ["red", "entorno"]);
});

test("el ejemplo versionado pasa en procesos aislados", () => {
  const verdict = nanolize(fileURLToPath(new URL("examples/nanolize/forum-offset", root)));
  assert.equal(verdict.status, "succeeded");
  assert.equal(verdict.passed, 7);
});

test("la skill Nanolize no da por verificada una reducción sin veredicto", async () => {
  const registry = createDefaultRegistry();
  const skill = registry.get("skill.nanolize");
  const result = await skill.run({ baselineSource, candidateSource });
  assert.equal(result.status, "partial");
  assert.equal(result.requiresHumanReview, true);
});

test("el corpus ampliado responde con la sección pertinente", () => {
  const corpus = JSON.parse(readFileSync(new URL("data/isabella/corpus.json", root), "utf8"));
  assert.deepEqual(corpus, buildCorpus(), "ejecuta pnpm isabella:corpus");
  assert.equal(corpus.sourceManifest.some((source) => source.path === "AGENTS.md"), false, "el corpus no debe ingerir AGENTS.md generado por Next.js");
  assert.ok(corpus.documents.length >= 24, String(corpus.documents.length));
  const first = (query) => searchCorpus(corpus, { query, limit: 3 }).artifacts;
  assert.ok(first("quién puede silenciar en el foro").some((item) => item.source.includes("foro")));
  assert.ok(first("criptografía poscuántica Kyber Dilithium").some((item) => item.source.includes("capabilities") || item.source.includes("heptafederacion")));
  assert.ok(first("veredicto de Nanolize").some((item) => item.source === "docs/isabella/nanolize.md" && item.section));
});

test("las rutas nuevas de ISA-API exigen token y responden", async () => {
  const env = { TAMV_INTERNAL_API_TOKEN: "t".repeat(40) };
  const call = (method, path, body, token = env.TAMV_INTERNAL_API_TOKEN) =>
    handleIsabellaRequest(
      new Request(`http://localhost/api/v1/isabella/${path}`, {
        method,
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      }),
      path.split("/"),
      { env },
    );
  assert.equal((await call("GET", "federation/map", undefined, "otro")).status, 401);
  assert.equal((await (await call("GET", "federation/map")).json()).data.summary.total, 20);
  assert.equal((await (await call("POST", "federation/assess", operation)).json()).data.verdict, "permit");
  assert.equal((await call("POST", "nanolize/analyze", { baselineSource: "", candidateSource: "" })).status, 422);
  assert.equal((await call("POST", "nanolize/analyze", { baselineSource, candidateSource })).status, 200);
});
