import test from "node:test";
import assert from "node:assert/strict";

import { runNativeMission } from "../lib/isabella/native-mission.ts";

const baseOperation = {
  action: {
    skillId: "skill.orion",
    action: "search",
    target: "corpus",
    dataClasses: ["public"],
    reversible: true,
    humanApproved: false,
    territorialImpact: "low",
    riskLevel: "low",
    consentGranted: false,
  },
  intent: "Buscar evidencia pública",
  description: "Prueba de misión nativa",
  impact: 1,
  benefit: 4,
  cost: 1,
  probability: 0.1,
};

test("native mission: compone federacion + hypercore(skip) + latido(skip) con hash auditable", async () => {
  let t = Date.parse("2026-03-01T00:00:00.000Z");
  const now = () => new Date(t++);
  const result = await runNativeMission(
    { missionId: "mission-test-1", operation: baseOperation, preflightText: "" },
    { now, env: {}, latidoHealthFn: async () => ({ ok: false, status: 503, code: "LATIDO_G_NOT_CONFIGURED" }), hypercorePreflightFn: async () => null },
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.record.schema, "tamv.isabella.native-mission.v1");
  assert.equal(result.record.missionId, "mission-test-1");
  assert.equal(result.record.status, "planned");
  assert.equal(result.record.federation.assessment.verdict, "permit");
  assert.equal(result.record.hypercore.configured, false);
  assert.equal(result.record.latido.requested, false);
  assert.equal(result.record.steps.length, 3);
  assert.match(result.record.recordHash, /^[a-f0-9]{64}$/);
  assert.deepEqual(result.record.replayContract.steps.map((s) => s.replay), ["safe", "safe", "safe"]);
});

test("native mission: bloquea cuando la operacion es invalida y no ejecuta pasos extra", async () => {
  const result = await runNativeMission({ operation: { nope: true } }, { now: () => new Date("2026-03-01T00:00:00.000Z"), env: {} });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.record.status, "blocked");
  assert.equal(result.record.federation.assessment.verdict, "block");
  assert.equal(result.record.steps.length, 1);
  assert.equal(result.record.steps[0].name, "federation_assessment");
});

test("native mission: incluye señal latido cuando se solicita", async () => {
  const result = await runNativeMission(
    { operation: baseOperation, includeLatido: true, preflightText: "hola" },
    {
      now: () => new Date("2026-03-01T00:00:00.000Z"),
      env: {},
      hypercorePreflightFn: async () => ({ verdict: "MECHANICALLY_VERIFIED", receipt: { hash: "abc" } }),
      latidoHealthFn: async () => ({ ok: true, data: { ok: true } }),
    },
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.record.status, "planned");
  assert.equal(result.record.hypercore.configured, true);
  assert.equal(result.record.hypercore.receiptHash, "abc");
  assert.equal(result.record.latido.requested, true);
  assert.equal(result.record.latido.code, "OK");
  assert.equal(result.record.steps.find((s) => s.name === "latido_signal")?.status, "ok");
});
