import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRepoRoot } from "../scripts/agents/lib/repo.mjs";
import { CANONICAL, GOVERNANCE_FILES, loadCanonical } from "../scripts/agents/lib/canonical.mjs";
import { verifyEnvelopeDigest } from "../scripts/agents/lib/evidence.mjs";
import { assertSupportedSchema, validateAgainstSchema } from "../scripts/agents/lib/schema.mjs";
import { validateConfiguration } from "../scripts/agents/validate-config.mjs";
import { verifyIntegrity } from "../scripts/agents/verify-integrity.mjs";
import { hasFinding } from "./agent-governance-fixtures.mjs";

const root = findRepoRoot();
const canonical = loadCanonical(root);

test("la constitución v4 existe y conserva la jerarquía de autoridad L0-L8", () => {
  const constitution = readFileSync(join(root, CANONICAL.constitution), "utf8");
  assert.match(constitution, /4\.0\.0/u);
  const levels = canonical.authorityBoundaries.document.layers.map((layer) => layer.level);
  assert.deepEqual(levels, ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"]);
  for (const invariantId of ["CROWN-AGENT-001", "CROWN-AGENT-002", "CROWN-AGENT-003", "CROWN-AGENT-004", "CROWN-AGENT-005", "CROWN-MIGRATION-001"]) {
    assert.ok(constitution.includes(invariantId), `la constitución debe mencionar ${invariantId}`);
  }
});

test("los archivos de gobernanza declarados existen en el repositorio", () => {
  for (const relativePath of GOVERNANCE_FILES) {
    assert.ok(existsSync(join(root, relativePath)), `falta ${relativePath}`);
  }
});

test("los invariantes obligatorios tienen enforcement existente", () => {
  const invariants = canonical.invariants.document.invariants;
  const ids = invariants.map((invariant) => invariant.id);
  for (const required of ["CROWN-AGENT-001", "CROWN-AGENT-002", "CROWN-AGENT-003", "CROWN-AGENT-004", "CROWN-AGENT-005", "CROWN-MIGRATION-001"]) {
    assert.ok(ids.includes(required), `falta ${required}`);
  }
  for (const invariant of invariants) {
    assert.ok(Array.isArray(invariant.enforcement) && invariant.enforcement.length > 0, `${invariant.id} sin enforcement`);
    for (const enforcementPath of invariant.enforcement) {
      assert.ok(existsSync(join(root, enforcementPath)), `${invariant.id} declara ${enforcementPath}, que no existe`);
    }
  }
});

test("los cinco contratos usan solo el subconjunto de JSON Schema soportado", () => {
  assert.equal(Object.keys(canonical.schemas).length, 5);
  for (const [key, entry] of Object.entries(canonical.schemas)) {
    assert.doesNotThrow(() => assertSupportedSchema(entry.schema), `contrato inválido: ${key}`);
  }
});

test("las entradas del registro de skills cumplen skill.schema.json (CROWN-AGENT-002)", () => {
  const skillSchema = canonical.schemas.skill.schema;
  const skills = canonical.registries.skills.document.skills;
  assert.ok(skills.length > 0);
  for (const skill of skills) {
    const errors = validateAgainstSchema(skillSchema, skill, { path: skill.id });
    assert.deepEqual(errors, [], `skill ${skill.id} incumple el contrato: ${errors.join("; ")}`);
    assert.match(skill.content_hash, /^[a-f0-9]{64}$/u);
    assert.ok(Array.isArray(skill.required_permissions));
    assert.ok(Array.isArray(skill.dependencies));
  }
});

test("validate-config no reporta hallazgos críticos ni altos sobre la configuración real", () => {
  const validation = validateConfiguration(root);
  const blocking = validation.findings.filter((finding) => ["CRITICAL", "HIGH"].includes(finding.severity));
  assert.deepEqual(blocking, [], `hallazgos bloqueantes: ${blocking.map((finding) => `${finding.code}:${finding.subject}`).join(", ")}`);
  assert.notEqual(validation.result, "fail");
  assert.equal(hasFinding(validation.findings, "PERMISSION_ESCALATION"), false);
  assert.equal(hasFinding(validation.findings, "SCHEMA_VIOLATION"), false);
  assert.equal(hasFinding(validation.findings, "POLICY_CONFLICT"), false);
});

test("verify-integrity confirma hashes de skills y digest de evidencias", () => {
  const integrity = verifyIntegrity(root);
  assert.equal(integrity.payload.skills.mismatched, 0);
  assert.equal(integrity.payload.skills.missing, 0);
  assert.equal(integrity.payload.skills.unregistered, 0);
  assert.equal(integrity.payload.skills.verified, integrity.payload.skills.registry);
  assert.ok(integrity.payload.evidence.verified.length >= 4, "deben existir al menos 4 evidencias verificadas");
  assert.equal(integrity.result, "pass");
});

test("cada evidencia comprometida tiene digest reproducible", () => {
  for (const relativePath of [CANONICAL.evidence.inventory, CANONICAL.evidence.dependencyGraph, CANONICAL.evidence.duplicates, CANONICAL.evidence.validation, CANONICAL.evidence.migration]) {
    const envelope = JSON.parse(readFileSync(join(root, relativePath), "utf8"));
    assert.deepEqual(verifyEnvelopeDigest(envelope), [], `${relativePath} con digest inválido`);
    assert.equal(envelope.constitution_version, "4.0.0");
  }
});

test("la validación constitucional es determinista", () => {
  const first = validateConfiguration(root);
  const second = validateConfiguration(root);
  assert.equal(first.evidence.digest, second.evidence.digest);
  assert.deepEqual(first.findings, second.findings);
});
