import test from "node:test";
import assert from "node:assert/strict";

import {
  createDefaultRegistry,
  DEFAULT_SKILL_IDS,
  evidenceGateSkill,
  makeResult,
  presentationOutlineSkill,
  readinessSkill,
  runSkill,
  scanForSecrets,
  redactSecrets,
  redactDeep,
  secretBoundarySkill,
  validateResult,
  computeReadiness,
  buildDeck,
} from "../lib/skills/index.ts";

const clock = () => new Date("2026-11-30T12:00:00.000Z");

function context(overrides = {}) {
  return {
    requestId: "req-test",
    locale: "es-MX",
    federation: "SOVEREIGNTY",
    intent: "test",
    clock,
    ...overrides,
  };
}

test("el registro por defecto es determinista y no admite identificadores duplicados", () => {
  const registry = createDefaultRegistry();
  assert.equal(registry.size(), DEFAULT_SKILL_IDS.length);
  assert.deepEqual(registry.list().map((skill) => skill.id), [...DEFAULT_SKILL_IDS]);
  assert.deepEqual(registry.byFederation("ETHICS").map((skill) => skill.id), ["governance.evidence-gate", "skill.lumen"]);
  assert.throws(() => registry.register(readinessSkill), /Skill duplicada/);
});

test("el marcador traduce estados a porcentajes sin inflar lo desconocido", () => {
  const output = computeReadiness({ verified: 63, declared: 15, unknown: 22, missing: 0 });
  assert.equal(output.total, 100);
  assert.equal(output.verifiedPct, 63);
  assert.equal(output.ceilingPct, 78);
  assert.equal(output.heuristicPct, 70.5);
  assert.equal(output.blockingPoints, 22);
  assert.equal(output.verdict, "not-ready");
  assert.throws(() => computeReadiness({ verified: 0, declared: 0, unknown: 0, missing: 0 }), /no tiene puntos/);
});

test("la skill de marcador devuelve éxito con evidencia y exige revisión humana", async () => {
  const result = await runSkill(
    readinessSkill,
    { verified: 63, declared: 15, unknown: 22, missing: 0 },
    context(),
  );
  assert.equal(result.status, "success");
  assert.equal(result.requiresHumanReview, true);
  assert.equal(result.evidence[0].source, "docs/production/readiness-scorecard.md");
  assert.match(result.summary, /63 % verificado/);
  assert.deepEqual(validateResult(result), []);
});

test("la compuerta de evidencia bloquea sin fuente y acepta con fuente localizable", async () => {
  const blocked = await runSkill(evidenceGateSkill, { claim: "Producción validada", evidence: [] }, context());
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.requiresHumanReview, true);

  const unverified = await runSkill(
    evidenceGateSkill,
    { claim: "Producción validada", evidence: [{ id: "e0", source: "nota interna", verified: false }] },
    context(),
  );
  assert.equal(unverified.status, "blocked");

  const partial = await runSkill(
    evidenceGateSkill,
    {
      claim: "Sitio en producción",
      evidence: [
        { id: "e1", source: "nota interna", verified: false },
        { id: "e3", source: "build-evidence", uri: "https://example.test/build-evidence.json", verified: true },
      ],
    },
    context(),
  );
  assert.equal(partial.status, "partial");

  const accepted = await runSkill(
    evidenceGateSkill,
    {
      claim: "Sitio en producción",
      evidence: [{ id: "e2", source: "build-evidence", uri: "https://example.test/build-evidence.json", verified: true }],
    },
    context(),
  );
  assert.equal(accepted.status, "success");
  assert.equal(accepted.requiresHumanReview, false);
  assert.deepEqual(accepted.data.verifiedSources, ["https://example.test/build-evidence.json"]);
});

test("la frontera de secretos bloquea y nunca reexpone el valor detectado", async () => {
  const token = `ghp_${"A".repeat(36)}`;
  const result = await runSkill(secretBoundarySkill, { text: `token=${token}`, purpose: "prueba" }, context());
  assert.equal(result.status, "blocked");
  assert.equal(result.requiresHumanReview, true);
  assert.ok(!JSON.stringify(result).includes(token));
  assert.match(result.summary, /token de GitHub/);

  const clean = await runSkill(secretBoundarySkill, { text: "texto institucional sin credenciales", purpose: "prueba" }, context());
  assert.equal(clean.status, "success");
});

test("la puerta de salida detecta patrones y redacta estructuras anidadas", () => {
  const awsKey = ["AKIA", "ABCDEFGHIJKLMNOP"].join("");
  const scan = scanForSecrets(`clave ${awsKey} fin`);
  assert.equal(scan.clean, false);
  assert.equal(scan.findings[0].pattern, "aws-access-key");

  const bearer = ["Bearer", " ", "abcdefghijklmnopqrstuvwxyz0123456789"].join("");
  const redacted = redactSecrets(`Authorization: ${bearer}`);
  assert.ok(!redacted.includes("abcdefghijklmnopqrstuvwxyz0123456789"));
  assert.match(redacted, /REDACTADO/);

  const stripeKey = ["sk_live_", "abcdefghijklmnopqrstuvwx"].join("");
  const deep = redactDeep({ nested: [{ value: stripeKey }] });
  assert.match(deep.nested[0].value, /REDACTADO/);
});

test("la política de capacidades deniega antes de ejecutar una skill", async () => {
  let runCalls = 0;
  const skill = {
    id: "test.protected-skill",
    name: "Skill protegida",
    version: "1.0.0",
    federation: "ETHICS",
    risk: "low",
    description: "Skill usada para comprobar denegación previa.",
    canRun: () => true,
    run: async () => {
      runCalls += 1;
      return makeResult({ skillId: "test.protected-skill", status: "success", summary: "no debe ejecutarse", data: null });
    },
  };
  const result = await runSkill(skill, {}, context(), {
    capability: {
      id: "skill.invoke",
      context: { authenticated: true, grantedScopes: [], purpose: "test-skill-invocation", environment: "test" },
    },
  });
  assert.equal(result.status, "blocked");
  assert.equal(result.requiresHumanReview, true);
  assert.equal(runCalls, 0);
  assert.ok(result.auditEvents.some((event) => event.detail === "capability-policy:MISSING_SCOPE"));
});

test("el ejecutor bloquea, falla por tiempo y degrada un éxito sin evidencia", async () => {
  const denied = await runSkill(
    { ...readinessSkill, canRun: () => false },
    { verified: 1, declared: 0, unknown: 0, missing: 0 },
    context(),
  );
  assert.equal(denied.status, "blocked");

  const slow = await runSkill(
    {
      ...readinessSkill,
      run: () => new Promise(() => {}),
    },
    { verified: 1, declared: 0, unknown: 0, missing: 0 },
    context(),
    { timeoutMs: 20 },
  );
  assert.equal(slow.status, "failed");
  assert.match(slow.warnings[0], /interrumpida/i);

  const noEvidence = await runSkill(
    {
      id: "test.no-evidence",
      name: "Sin evidencia",
      version: "1.0.0",
      federation: "ETHICS",
      risk: "low",
      description: "Devuelve éxito sin evidencia.",
      canRun: () => true,
      run: async () => makeResult({ skillId: "test.no-evidence", status: "success", summary: "ok", data: null }),
    },
    {},
    context(),
  );
  assert.equal(noEvidence.status, "partial");
  assert.ok(noEvidence.warnings.some((warning) => /evidencia/i.test(warning)));
});

test("el guion de presentación separa hechos verificados de pendientes", async () => {
  const verifiedFacts = [
    { claim: "Sitio desplegado en Vercel", source: "build-evidence.json", verified: true },
    { claim: "599 pruebas aprobadas", source: "tests/", verified: true },
  ];
  const deck = buildDeck({ title: "TAMV", audience: "Consejo", facts: verifiedFacts });
  assert.equal(deck.slides.length, 3);
  assert.deepEqual(deck.unverified, []);

  const success = await runSkill(presentationOutlineSkill, { title: "TAMV", audience: "Consejo", facts: verifiedFacts }, context());
  assert.equal(success.status, "success");
  assert.equal(success.data.slides[1].sources.length, 2);

  const partial = await runSkill(
    presentationOutlineSkill,
    {
      title: "TAMV",
      audience: "Consejo",
      facts: [...verifiedFacts, { claim: "Certificación externa vigente", source: "sin fuente", verified: false }],
    },
    context(),
  );
  assert.equal(partial.status, "partial");
  assert.deepEqual(partial.data.unverified, ["Certificación externa vigente"]);
  assert.equal(partial.requiresHumanReview, true);
});

test("validateResult rechaza un éxito sin evidencia verificada", () => {
  const problems = validateResult(
    makeResult({
      skillId: "x",
      status: "success",
      summary: "ok",
      data: null,
      evidence: [{ id: "e", source: "s", verified: false }],
    }),
  );
  assert.ok(problems.some((problem) => /no verificada/.test(problem)));
});
