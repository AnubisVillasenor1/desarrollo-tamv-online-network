import assert from "node:assert/strict";
import test from "node:test";

import { runSkill } from "../lib/skills/registry.ts";

const context = {
  requestId: "request-output-gate-test",
  locale: "es-MX",
  federation: "EDUCATION",
  intent: "unit-test",
};

const dummyCredential = `Bearer ${"z".repeat(48)}`;

function skill(overrides = {}) {
  return {
    id: "skill.output-gate-test",
    name: "Output gate test",
    version: "1.0.0",
    federation: "EDUCATION",
    risk: "low",
    description: "Test fixture for the skill output gate.",
    canRun: () => true,
    run: async () => ({
      skillId: "skill.output-gate-test",
      status: "partial",
      summary: "Resultado de prueba.",
      data: { computed: true },
      evidence: [],
      warnings: [],
      auditEvents: [],
      requiresHumanReview: false,
    }),
    ...overrides,
  };
}

test("canRun exceptions never expose internal exception messages", async () => {
  const result = await runSkill(
    skill({
      canRun: () => {
        throw new Error(`Internal failure containing ${dummyCredential}`);
      },
    }),
    {},
    context,
  );

  const serialized = JSON.stringify(result);
  assert.equal(result.status, "failed");
  assert.match(result.summary, /no fue posible validar/i);
  assert.doesNotMatch(serialized, /Internal failure/);
  assert.doesNotMatch(serialized, /Bearer z{48}/);
});

test("run exceptions never expose internal exception messages", async () => {
  const result = await runSkill(
    skill({
      run: async () => {
        throw new Error(`Internal failure containing ${dummyCredential}`);
      },
    }),
    {},
    context,
  );

  const serialized = JSON.stringify(result);
  assert.equal(result.status, "failed");
  assert.match(result.summary, /no pudo completar la ejecución/i);
  assert.doesNotMatch(serialized, /Internal failure/);
  assert.doesNotMatch(serialized, /Bearer z{48}/);
});

test("secret detection covers evidence and audit event details returned to the agent", async () => {
  const result = await runSkill(
    skill({
      run: async () => ({
        skillId: "skill.output-gate-test",
        status: "partial",
        summary: "Resultado con referencias.",
        data: { computed: true },
        evidence: [{
          id: "evidence-1",
          source: "test-fixture",
          excerpt: `Credential: ${dummyCredential}`,
          verified: false,
        }],
        warnings: [],
        auditEvents: [{
          id: "event-1",
          type: "skill.completed",
          skillId: "skill.output-gate-test",
          at: "2026-12-15T00:00:00.000Z",
          detail: `Internal context: ${dummyCredential}`,
        }],
        requiresHumanReview: true,
      }),
    }),
    {},
    context,
  );

  const serialized = JSON.stringify(result);
  assert.equal(result.status, "blocked");
  assert.match(serialized, /REDACTADO:token Bearer/);
  assert.doesNotMatch(serialized, /Bearer z{48}/);
});

test("the gate also scans caller-provided evidence on a declined invocation", async () => {
  const result = await runSkill(
    skill({ canRun: () => false }),
    {},
    {
      ...context,
      evidence: [{
        id: "caller-evidence",
        source: "untrusted-input",
        excerpt: dummyCredential,
        verified: false,
      }],
    },
  );

  assert.equal(result.status, "blocked");
  assert.match(JSON.stringify(result.evidence), /REDACTADO:token Bearer/);
  assert.doesNotMatch(JSON.stringify(result), /Bearer z{48}/);
});

test("non-serializable skill output is blocked without propagating its payload", async () => {
  const circular = {};
  circular.self = circular;

  const result = await runSkill(
    skill({
      run: async () => ({
        skillId: "skill.output-gate-test",
        status: "partial",
        summary: "Circular test result.",
        data: circular,
        evidence: [],
        warnings: [],
        auditEvents: [],
        requiresHumanReview: true,
      }),
    }),
    {},
    context,
  );

  assert.equal(result.status, "blocked");
  assert.equal(result.data, null);
  assert.match(result.summary, /bloqueó porque no pudo validarse/i);
});
