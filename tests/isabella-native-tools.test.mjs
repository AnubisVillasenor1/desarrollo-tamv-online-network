import assert from "node:assert/strict";
import test from "node:test";

import { isabellaNativeTools } from "../lib/isabella-native-tools.ts";

const toolNames = [
  "searchLocalKnowledge",
  "synthesizeProvidedSources",
  "simulateImpact",
  "draftMemoryEntry",
  "evaluateGovernance",
  "assessReadiness",
  "checkClaimEvidence",
  "scanTextForSecrets",
  "outlinePresentation",
  "analyzeCodeReduction",
];

test("Isabella exposes every registered native TAMV skill as an agent tool", () => {
  assert.deepEqual(Object.keys(isabellaNativeTools).sort(), [...toolNames].sort());
  for (const nativeTool of Object.values(isabellaNativeTools)) {
    assert.equal(typeof nativeTool.execute, "function");
  }
});

test("ORION uses the checked-in local corpus and returns an auditable non-persistent result", async () => {
  const result = await isabellaNativeTools.searchLocalKnowledge.execute({ query: "gobernanza evidencia", limit: 3 });
  assert.equal(result.skillId, "skill.orion");
  assert.ok(result.output.artifacts.length > 0);
  assert.ok(result.evidence.some((item) => item.source === "data/isabella/corpus.json"));
  assert.equal(result.persistence, "none");
});

test("model-supplied presentation evidence cannot be promoted to verified", async () => {
  const input = {
    title: "Resumen de evidencia",
    audience: "Equipo",
    facts: [{ claim: "El proyecto describe una capacidad", source: "nota del usuario" }],
  };
  assert.equal(isabellaNativeTools.outlinePresentation.inputSchema.safeParse({
    ...input,
    facts: [{ ...input.facts[0], verified: true }],
  }).success, false);

  const result = await isabellaNativeTools.outlinePresentation.execute(input);
  assert.equal(result.status, "partial");
  assert.equal(result.requiresHumanReview, true);
  assert.deepEqual(result.output.unverified, [input.facts[0].claim]);
});

test("governance chat input cannot claim consent or human approval", () => {
  const proposal = {
    skillId: "skill.orion",
    action: "search",
    target: "external",
    dataClasses: ["personal"],
    reversible: false,
    territorialImpact: "high",
    riskLevel: "critical",
  };
  assert.equal(isabellaNativeTools.evaluateGovernance.inputSchema.safeParse({ ...proposal, humanApproved: true }).success, false);
  assert.equal(isabellaNativeTools.evaluateGovernance.inputSchema.safeParse({ ...proposal, consentGranted: true }).success, false);
});

test("MNEMOS creates only an unverified draft and never persists it", async () => {
  const result = await isabellaNativeTools.draftMemoryEntry.execute({
    category: "memoria_comunitaria",
    title: "Borrador de memoria",
    description: "Texto de ejemplo aportado para revisar antes de cualquier uso.",
    occurredAt: "2026-12-15T12:00:00.000Z",
    actor: "solicitante",
    evidence: [{ id: "ref-1", source: "material aportado en el chat" }],
    retention: "rotating",
  });
  assert.equal(result.status, "partial");
  assert.equal(result.requiresHumanReview, true);
  assert.equal(result.output.canonicalEntry.evidence[0].verified, false);
  assert.equal(result.persistence, "none");
});
