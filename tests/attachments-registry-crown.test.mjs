import assert from "node:assert/strict";
import test from "node:test";

import {
  SOURCE_REGISTRY, registryHash, validateSourceRegistry,
} from "../lib/research/source-registry.ts";
import { evaluateCrown } from "../lib/governance/crown.ts";
import { validateScratchpad } from "../lib/isabella/scratchpad.ts";

test("registro: 16 adjuntos válidos, hash estable, duplicados declarados", () => {
  const validation = validateSourceRegistry();
  assert.equal(validation.ok, true, validation.problems.join("; "));
  assert.equal(validation.total, 16);
  assert.match(registryHash(), /^sha256:[0-9a-f]{64}$/);
  const byName = new Map(SOURCE_REGISTRY.map((s) => [s.name, s]));
  assert.equal(byName.get("msr_journal_V2.h").duplicateOf, "msr_journal.h");
  assert.equal(byName.get("msr_journal_V3.c").duplicateOf, "msr_journal_V2.c");
  assert.equal(byName.get("pasted-text.txt").duplicateOf, "cambios-operaciones.txt");
  for (const source of SOURCE_REGISTRY) {
    assert.match(source.sha256, /^[0-9a-f]{64}$/);
    assert.ok(source.bytes > 0);
  }
});

test("guardias: papers de terceros y CV no redistribuibles; Buehler sin DOI", () => {
  for (const source of SOURCE_REGISTRY) {
    if (source.licenseStatus.startsWith("third_party") || source.licenseStatus === "personal") {
      assert.equal(source.redistribute, false, source.name);
    }
  }
  const buehler = SOURCE_REGISTRY.find((s) => s.name.startsWith("Supersonic"));
  assert.equal(buehler.doi, null);
  assert.equal(buehler.arxivId, null);
  const programgen = SOURCE_REGISTRY.find((s) => s.name.startsWith("ProgramGen"));
  assert.equal(programgen.arxivId, "2612.03336");
  assert.equal(programgen.doi, null);
  const quantum = SOURCE_REGISTRY.find((s) => s.name.startsWith("Quantum"));
  assert.equal(quantum.arxivId, "2612.13694");
});

function crownInput(overrides = {}) {
  const factor = { present: true, evidence_ref: "sha256:abc" };
  return {
    operation_id: "op-1",
    operation_type: "publish",
    decision_class: "D1",
    factors: {
      identity: factor, authority: factor, policy: factor,
      evidence: factor, safety: factor, validity: factor,
    },
    expires_at: "2026-12-14T00:00:00.000Z",
    evaluated_at: "2026-12-13T00:00:00.000Z",
    ...overrides,
  };
}

test("CROWN: ALLOW exige los 6 factores con evidencia y vigencia", () => {
  const verdict = evaluateCrown(crownInput());
  assert.equal(verdict.verdict, "ALLOW");
  assert.equal(verdict.allow_product, 1);
  assert.match(verdict.verdict_digest, /^sha256:[0-9a-f]{64}$/);
  // Determinista: mismo input, mismo digest.
  assert.equal(evaluateCrown(crownInput()).verdict_digest, verdict.verdict_digest);
});

test("CROWN: sin VALIDITY vigente o sin evidence_ref es REJECT", () => {
  const expired = evaluateCrown(crownInput({ expires_at: "2026-12-12T00:00:00.000Z" }));
  assert.equal(expired.verdict, "REJECT");
  assert.deepEqual(expired.missing_factors, ["validity"]);
  const noExpiry = crownInput();
  delete noExpiry.expires_at;
  assert.equal(evaluateCrown(noExpiry).verdict, "REJECT");
  const bare = crownInput();
  bare.factors = { ...bare.factors, identity: { present: true } };
  const verdict = evaluateCrown(bare);
  assert.equal(verdict.verdict, "REJECT");
  assert.deepEqual(verdict.missing_factors, ["identity"]);
});

test("CROWN: precedencia REJECT > ESCALATE > REPAIR > DEGRADE > ALLOW", () => {
  assert.equal(evaluateCrown(crownInput({ decision_class: "D3" })).verdict, "ESCALATE");
  assert.equal(
    evaluateCrown(crownInput({ repairable_defects: ["falta firma"] })).verdict, "REPAIR",
  );
  assert.equal(
    evaluateCrown(crownInput({ degraded_scope: "solo lectura" })).verdict, "DEGRADE",
  );
  assert.equal(
    evaluateCrown(crownInput({
      decision_class: "D3", repairable_defects: ["x"], degraded_scope: "y",
    })).verdict,
    "ESCALATE",
  );
});

test("scratchpad: plan válido sugiere factores sin auto-conceder identidad/autoridad", () => {
  const result = validateScratchpad({
    plan_id: "plan-1",
    domain: "DIGITAL",
    federation: "F1",
    intent: "publicar nota técnica",
    steps: [
      { id: "s1", kind: "read", target: "repo", rationale: "leer estado actual", token_estimate: 100 },
      {
        id: "s2", kind: "emit", target: "hub", rationale: "emitir con evidencia",
        evidence_ref: "sha256:def", token_estimate: 200, depends_on: ["s1"],
      },
    ],
    budget: { max_steps: 5, max_tokens: 1000 },
    economic_asset_touch: false,
    proposed_output_ref: "draft:1",
  });
  assert.equal(result.valid, true, result.problems.join("; "));
  assert.equal(result.suggested_factors.identity.present, false);
  assert.equal(result.suggested_factors.authority.present, false);
  assert.equal(result.suggested_factors.validity.present, false);
  assert.equal(result.suggested_factors.safety.present, true);
});

test("scratchpad: mutación sin evidencia y toque económico invalidan", () => {
  const result = validateScratchpad({
    plan_id: "plan-2",
    domain: "DISTRIBUTED",
    federation: "F7",
    intent: "x",
    steps: [{ id: "s1", kind: "mutate", target: "db", rationale: "mutar sin leer", token_estimate: 10 }],
    budget: { max_steps: 5, max_tokens: 100 },
    economic_asset_touch: true,
    proposed_output_ref: "draft:2",
  });
  assert.equal(result.valid, false);
  assert.ok(result.problems.some((p) => p.includes("evidence_ref")));
  assert.ok(result.problems.some((p) => p.includes("activos económicos")));
});
