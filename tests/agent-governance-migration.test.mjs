import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRepoRoot } from "../scripts/agents/lib/repo.mjs";
import { CANONICAL, GOVERNANCE_FILES, loadCanonical } from "../scripts/agents/lib/canonical.mjs";
import { serializeEnvelope } from "../scripts/agents/lib/evidence.mjs";
import { buildMigrationReport, renderMigrationMarkdown } from "../scripts/agents/migration-report.mjs";
import { validateConfiguration } from "../scripts/agents/validate-config.mjs";
import { createRepositoryFixture, hasFinding } from "./agent-governance-fixtures.mjs";

const root = findRepoRoot();
const canonical = loadCanonical(root);

test("la fase V no está iniciada y ninguna configuración de proveedor es mutable en esta entrega", () => {
  const report = buildMigrationReport(root);
  const phaseFive = report.payload.phases.find((phase) => phase.phase === "V");
  assert.equal(phaseFive.status, "not_started");
  assert.equal(report.payload.reversibility.phase_v_executed, false);
  assert.equal(report.payload.reversibility.legacy_configs_modified, 0);
  assert.equal(report.payload.reversibility.providers_mutable_in_phase_v, 0);
  for (const provider of canonical.registries.providers.document.providers) {
    assert.equal(provider.mutable_in_phase_v, false, `${provider.id} debe permanecer inmutable en fase V`);
  }
  for (const entry of report.payload.legacy_directories) {
    for (const legacyPath of entry.paths) assert.ok(existsSync(join(root, legacyPath)), `la ruta de proveedor ${legacyPath} desapareció`);
  }
});

test("CROWN-AGENT-005: el informe documenta una ruta de recuperación comprobable", () => {
  const report = buildMigrationReport(root);
  assert.equal(report.payload.reversibility.strategy, "git");
  assert.match(report.payload.reversibility.restore_command_template, /git restore/u);
  const markdown = renderMigrationMarkdown(report.payload);
  assert.match(markdown, /Reversibilidad/u);
  assert.match(markdown, /git restore/u);
});

test("las fases I a IV están completas sobre el repositorio actual", () => {
  const report = buildMigrationReport(root);
  for (const phase of report.payload.phases.slice(0, 4)) {
    assert.equal(phase.status, "complete", `fase ${phase.phase} (${phase.name}) incompleta`);
  }
  assert.deepEqual(report.findings, []);
  assert.equal(report.result, "pass");
});

test("los criterios de aceptación críticos se cumplen", () => {
  const report = buildMigrationReport(root);
  const criteria = Object.fromEntries(report.payload.acceptance_criteria.map((criterion) => [criterion.id, criterion]));
  for (const id of ["critical_conflicts", "skills_inventory", "adapters", "governance", "reversibility", "traceability", "security", "ci_dependencies"]) {
    assert.equal(criteria[id].status, "met", `criterio ${id} no cumplido: ${criteria[id].detail}`);
  }
  assert.equal(criteria.capacity_loss.status, "not_applicable");
  assert.equal(report.payload.totals.criteria_met, report.payload.totals.criteria_total);
});

test("las evidencias de migración comprometidas están actualizadas (--check)", () => {
  const report = buildMigrationReport(root);
  assert.equal(readFileSync(join(root, CANONICAL.evidence.migration), "utf8"), serializeEnvelope(report.evidence));
  assert.equal(readFileSync(join(root, CANONICAL.evidence.migrationMarkdown), "utf8"), renderMigrationMarkdown(report.payload));
});

test("el informe de migración es determinista", () => {
  const first = buildMigrationReport(root);
  const second = buildMigrationReport(root);
  assert.equal(first.evidence.digest, second.evidence.digest);
  assert.deepEqual(first.payload, second.payload);
});

test("existen pruebas de gobernanza y workflows declarados por la fase IV", () => {
  for (const workflow of [".github/workflows/agent-governance.yml", ".github/workflows/skill-integrity.yml", ".github/workflows/architecture-drift.yml"]) {
    assert.ok(existsSync(join(root, workflow)), `falta ${workflow}`);
  }
  for (const testFile of [
    "tests/agent-governance-constitutional.test.mjs",
    "tests/agent-governance-compatibility.test.mjs",
    "tests/agent-governance-permissions.test.mjs",
    "tests/agent-governance-drift.test.mjs",
    "tests/agent-governance-migration.test.mjs",
  ]) {
    assert.ok(existsSync(join(root, testFile)), `falta ${testFile}`);
  }
});

test("el registro de proveedores declara estrategias de migración para cada directorio legado", () => {
  const strategies = new Set(canonical.registries.providers.document.providers.map((provider) => provider.migration_strategy));
  for (const expected of ["extract_common", "unify_instructions", "centralize_policies", "preserve_executables", "determine_dependencies", "preserve_tests", "preserve_ci", "preserve_automation", "review_deploy_deps"]) {
    assert.ok(strategies.has(expected), `falta la estrategia ${expected}`);
  }
});

test("CROWN-MIGRATION-001: los duplicados se clasifican pero nunca se marcan como eliminables sin revisión", () => {
  const report = buildMigrationReport(root);
  assert.equal(report.payload.totals.critical_findings, 0);
  for (const group of canonical.compatibility.exceptions.document.exceptions) {
    assert.equal(group.reversible, true);
    assert.equal(group.review, "human_required");
  }
  const markdown = renderMigrationMarkdown(report.payload);
  assert.match(markdown, /no modificados/u);
});

test("mutación del fixture: declarar mutable_in_phase_v=true es CRITICAL y bloquea reversibilidad", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.registry.providers, (text) => text.replace("mutable_in_phase_v: false", "mutable_in_phase_v: true"));
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "MIGRATION_MUTABILITY_DECLARED", "CRITICAL"), true);
    assert.equal(validation.result, "fail");

    const report = buildMigrationReport(fixture.root);
    const reversibility = report.payload.acceptance_criteria.find((criterion) => criterion.id === "reversibility");
    assert.equal(reversibility.status, "not_met");
    assert.equal(report.payload.reversibility.providers_mutable_in_phase_v, 1);
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: declarar una ruta legada inexistente produce DANGLING_REFERENCE", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.registry.providers, (text) => text.replace("      - .entire/settings.json\n", "      - .entire/no-existe.json\n"));
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "DANGLING_REFERENCE", "HIGH"), true);
  } finally {
    fixture.cleanup();
  }
});

test("todos los archivos canónicos declarados existen", () => {
  for (const relativePath of GOVERNANCE_FILES) assert.ok(existsSync(join(root, relativePath)), `falta ${relativePath}`);
});
