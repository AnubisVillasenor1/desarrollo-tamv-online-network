import assert from "node:assert/strict";
import test from "node:test";
import { scoreGovernanceControls } from "../lib/governance/self-assessment.ts";

test("mantiene separadas la utilidad y la confianza, sin permitir que una compense a la otra", () => {
  const result = scoreGovernanceControls([
    { weight: 2, dimension: "utility", answer: "yes" },
    { weight: 2, dimension: "utility", answer: "partial" },
    { weight: 3, dimension: "trust", answer: "unknown" },
    { weight: 3, dimension: "trust", answer: "yes" },
  ]);

  assert.deepEqual(result, {
    dimensions: {
      utility: { percentage: 75, applicable: 2 },
      trust: { percentage: 50, applicable: 2 },
    },
    answered: 4,
    applicable: 4,
    attention: 2,
  });
});

test("las respuestas no aplicables se excluyen y un eje sin base no inventa un porcentaje", () => {
  assert.deepEqual(scoreGovernanceControls([
    { weight: 3, dimension: "utility", answer: "yes" },
    { weight: 2, dimension: "trust", answer: "not_applicable" },
  ]), {
    dimensions: {
      utility: { percentage: 100, applicable: 1 },
      trust: { percentage: null, applicable: 0 },
    },
    answered: 2,
    applicable: 1,
    attention: 0,
  });

  assert.deepEqual(scoreGovernanceControls([
    { weight: 3, dimension: "trust", answer: "not_applicable" },
  ]), {
    dimensions: {
      utility: { percentage: null, applicable: 0 },
      trust: { percentage: null, applicable: 0 },
    },
    answered: 1,
    applicable: 0,
    attention: 0,
  });
});

test("las respuestas desconocidas no reciben cobertura y permanecen como tareas pendientes", () => {
  assert.deepEqual(scoreGovernanceControls([
    { weight: 3, dimension: "trust", answer: "unknown" },
    { weight: 1, dimension: "trust", answer: "yes" },
  ]), {
    dimensions: {
      utility: { percentage: null, applicable: 0 },
      trust: { percentage: 25, applicable: 2 },
    },
    answered: 2,
    applicable: 2,
    attention: 1,
  });
});
