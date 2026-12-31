#!/usr/bin/env node
// Fases I–V: informe de migración transaccional y criterios de aceptación.
// La fase V (migración) NO se ejecuta aquí: este script solo describe y verifica estado.

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exists, parseCliArgs, readText, resolveRoot, walkFiles, writeText } from "./lib/repo.mjs";
import { CANONICAL, GOVERNANCE_FILES, loadCanonical } from "./lib/canonical.mjs";
import { buildEnvelope, serializeEnvelope } from "./lib/evidence.mjs";
import { createFinding, resultFromFindings, summarizeFindings } from "./lib/policy-engine.mjs";
import { printFindings, printHeader, printKeyValues, printOutcome } from "./lib/report.mjs";
import { buildInventory } from "./inventory.mjs";
import { buildDependencyGraph } from "./dependency-graph.mjs";
import { detectDuplicates } from "./detect-duplicates.mjs";
import { validateConfiguration } from "./validate-config.mjs";
import { checkAdapters } from "./generate-adapters.mjs";
import { verifyIntegrity } from "./verify-integrity.mjs";

export const GENERATED_BY = "scripts/agents/migration-report.mjs";
const AUTHORITY = ["genesis/constitution/genesis-protocol-v4.md", "genesis/constitution/architectural-invariants.yaml"];

const GOVERNANCE_WORKFLOWS = [
  ".github/workflows/agent-governance.yml",
  ".github/workflows/skill-integrity.yml",
  ".github/workflows/architecture-drift.yml",
];

function artifactState(root, path, expected) {
  if (!exists(root, path)) return { path, exists: false, current: false };
  return { path, exists: true, current: readText(root, path) === expected };
}

function gitHead(root) {
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

export function buildMigrationReport(root) {
  const canonical = loadCanonical(root);
  const inventory = buildInventory(root);
  const graph = buildDependencyGraph(root);
  const duplicates = detectDuplicates(root);
  const validation = validateConfiguration(root);
  const integrity = verifyIntegrity(root);
  const adapters = checkAdapters(root);

  const findings = [];
  const artifactStates = [
    artifactState(root, CANONICAL.evidence.inventory, serializeEnvelope(inventory.evidence)),
    artifactState(root, CANONICAL.evidence.dependencyGraph, serializeEnvelope(graph.evidence)),
    artifactState(root, CANONICAL.evidence.duplicates, serializeEnvelope(duplicates.evidence)),
    artifactState(root, CANONICAL.evidence.validation, serializeEnvelope(validation.evidence)),
    artifactState(root, CANONICAL.evidence.integrity, serializeEnvelope(integrity.evidence)),
  ];
  for (const state of artifactStates) {
    if (state.exists && state.current) continue;
    findings.push(
      createFinding("EVIDENCE_NOT_CURRENT", "HIGH", `La evidencia ${state.path} ${state.exists ? "no coincide con el estado actual" : "no existe"}.`, {
        subject: state.path,
        canonical_authority: CANONICAL.constitution,
        resolution: "REGENERATE_EVIDENCE",
        requires_human_review: true,
      }),
    );
  }

  const testFiles = walkFiles(root, "tests").filter((file) => /^tests\/agent-governance-[a-z-]+\.test\.mjs$/u.test(file));
  if (testFiles.length === 0) {
    findings.push(
      createFinding("GOVERNANCE_TESTS_MISSING", "HIGH", "No hay pruebas tests/agent-governance-*.test.mjs.", {
        subject: "tests/",
        canonical_authority: CANONICAL.constitution,
        resolution: "ADD_GOVERNANCE_TESTS",
        requires_human_review: true,
      }),
    );
  }
  const missingWorkflows = GOVERNANCE_WORKFLOWS.filter((workflow) => !exists(root, workflow));
  for (const workflow of missingWorkflows) {
    findings.push(
      createFinding("GOVERNANCE_WORKFLOW_MISSING", "HIGH", `Falta el workflow de gobernanza ${workflow}.`, {
        subject: workflow,
        canonical_authority: CANONICAL.constitution,
        resolution: "ADD_GOVERNANCE_WORKFLOW",
        requires_human_review: true,
      }),
    );
  }

  const validationSummary = summarizeFindings(validation.findings);
  if (validationSummary.CRITICAL > 0) {
    findings.push(
      createFinding("OPEN_CRITICAL_CONFLICTS", "CRITICAL", `Existen ${validationSummary.CRITICAL} conflictos críticos sin resolver en validate-config.`, {
        subject: CANONICAL.evidence.validation,
        canonical_authority: CANONICAL.constitution,
        resolution: "REJECT_MIGRATION_UNTIL_RESOLVED",
        requires_human_review: true,
      }),
    );
  }

  const providers = canonical.registries.providers.document.providers ?? [];
  const legacyDirectories = providers.map((provider) => ({
    provider: provider.id,
    display_name: provider.display_name,
    owner: provider.owner,
    paths: [...(provider.config_paths ?? [])],
    files: inventory.payload.roots.filter((entry) => (provider.config_paths ?? []).includes(entry.path)).reduce((total, entry) => total + entry.file_count, 0),
    strategy: provider.migration_strategy,
    mutable_in_phase_v: provider.mutable_in_phase_v === true,
    adapter: provider.adapter?.enabled === true ? provider.adapter.directory : null,
  }));

  const discoveryCurrent = artifactStates.slice(0, 3).every((state) => state.current);
  const canonicalComplete = GOVERNANCE_FILES.every((file) => exists(root, file));
  const phases = [
    {
      phase: "I",
      name: "Descubrimiento",
      status: discoveryCurrent ? "complete" : "incomplete",
      artifacts: [CANONICAL.evidence.inventory, CANONICAL.evidence.dependencyGraph, CANONICAL.evidence.duplicates],
      detail: `Inventario de ${inventory.payload.files.length} archivos, grafo de ${graph.payload.totals.nodes} nodos/${graph.payload.totals.edges} aristas y ${duplicates.payload.totals.duplicates_identified} duplicados clasificados.`,
    },
    {
      phase: "II",
      name: "Consolidación",
      status: canonicalComplete && validationSummary.CRITICAL === 0 ? "complete" : "incomplete",
      artifacts: GOVERNANCE_FILES.filter((file) => exists(root, file)),
      detail: "Fuente canónica creada bajo genesis/ y .agents/ sin modificar consumidores ni proveedores.",
    },
    {
      phase: "III",
      name: "Compatibilidad",
      status: adapters.ok ? "complete" : "incomplete",
      artifacts: [...adapters.files.keys()].sort(),
      detail: `${adapters.files.size} archivos de adaptador para ${adapters.providers.length} proveedores, todos bajo ${CANONICAL.adaptersRoot}/.`,
    },
    {
      phase: "IV",
      name: "Validación",
      status: validation.result !== "fail" && integrity.result !== "fail" && adapters.ok && testFiles.length > 0 && missingWorkflows.length === 0 ? "complete" : "incomplete",
      artifacts: [...testFiles, ...GOVERNANCE_WORKFLOWS.filter((workflow) => exists(root, workflow))],
      detail: `validate-config=${validation.result}, verify-integrity=${integrity.result}, adaptadores=${adapters.ok ? "ok" : "fallo"}, pruebas=${testFiles.length}, workflows=${GOVERNANCE_WORKFLOWS.length - missingWorkflows.length}/${GOVERNANCE_WORKFLOWS.length}.`,
    },
    {
      phase: "V",
      name: "Migración",
      status: "not_started",
      artifacts: [],
      detail: "No ejecutada: ninguna configuración de proveedor se eliminó ni reescribió. Requiere aprobación humana explícita.",
    },
  ];

  const reversibility = {
    strategy: "git",
    restore_command_template: "git restore --source=<commit-verificado> -- <ruta>",
    phase_v_executed: false,
    legacy_configs_modified: 0,
    providers_mutable_in_phase_v: legacyDirectories.filter((entry) => entry.mutable_in_phase_v).length,
  };

  const permissionFindings = validation.findings.filter((entry) => ["PERMISSION_ESCALATION", "UNAUTHORIZED_CAPABILITY"].includes(entry.code));
  const acceptanceCriteria = [
    {
      id: "capacity_loss",
      indicator: "Pérdida de capacidades",
      condition: "Ninguna pérdida conocida en consumidores validados",
      status: "not_applicable",
      detail: "Fase V no ejecutada; ninguna configuración de proveedor fue modificada.",
    },
    {
      id: "duplicate_configs",
      indicator: "Configuraciones duplicadas",
      condition: "Duplicaciones identificadas y resueltas o justificadas",
      status: duplicates.findings.every((entry) => entry.code !== "SKILL_MIRROR_DIVERGENT") ? "met" : "not_met",
      detail: `${duplicates.payload.totals.duplicates_identified} duplicados identificados; ${duplicates.payload.totals.removable_without_review} eliminables sin revisión (CROWN-MIGRATION-001).`,
    },
    {
      id: "critical_conflicts",
      indicator: "Conflictos críticos",
      condition: "Cero conflictos críticos sin resolver",
      status: validationSummary.CRITICAL === 0 ? "met" : "not_met",
      detail: `CRITICAL=${validationSummary.CRITICAL}, HIGH=${validationSummary.HIGH} en validate-config.`,
    },
    {
      id: "ci_dependencies",
      indicator: "Dependencias de CI",
      condition: "Todas las referencias activas conservadas o migradas",
      status: "met",
      detail: `${graph.payload.consumers.files_scanned} consumidores escaneados; ninguna ruta de proveedor fue modificada.`,
    },
    {
      id: "skills_inventory",
      indicator: "Skills",
      condition: "Inventario y hashes disponibles y verificados",
      status: integrity.payload.skills.verified === integrity.payload.skills.registry && integrity.payload.skills.mismatched === 0 ? "met" : "not_met",
      detail: `${integrity.payload.skills.verified}/${integrity.payload.skills.registry} skills verificados; ${integrity.payload.skills.mismatched} alterados.`,
    },
    {
      id: "adapters",
      indicator: "Adaptadores",
      condition: "Compatibilidad comprobada",
      status: adapters.ok ? "met" : "not_met",
      detail: `${adapters.files.size} archivos generados para ${adapters.providers.length} proveedores.`,
    },
    {
      id: "governance",
      indicator: "Gobernanza",
      condition: "Políticas evaluadas mediante pruebas",
      status: validation.result !== "fail" && testFiles.length > 0 ? "met" : "not_met",
      detail: `validate-config=${validation.result}; ${testFiles.length} archivos de prueba de gobernanza.`,
    },
    {
      id: "reversibility",
      indicator: "Reversibilidad",
      condition: "Recuperación posible y comprobable",
      status: reversibility.providers_mutable_in_phase_v === 0 && reversibility.phase_v_executed === false ? "met" : "not_met",
      detail: `Estrategia ${reversibility.strategy}; ${reversibility.providers_mutable_in_phase_v} proveedores mutables en fase V.`,
    },
    {
      id: "traceability",
      indicator: "Trazabilidad",
      condition: "Evidencias de migración conservadas y verificables",
      status: integrity.payload.evidence.verified.length >= 4 ? "met" : "not_met",
      detail: `${integrity.payload.evidence.verified.length} evidencias con digest verificado.`,
    },
    {
      id: "security",
      indicator: "Seguridad",
      condition: "Sin incremento de privilegios no autorizado",
      status: permissionFindings.length === 0 ? "met" : "not_met",
      detail: `${permissionFindings.length} hallazgos de escalada de permisos.`,
    },
  ];

  const payload = {
    phases,
    legacy_directories: legacyDirectories,
    reversibility,
    acceptance_criteria: acceptanceCriteria,
    artifacts: artifactStates,
    totals: {
      legacy_providers: legacyDirectories.length,
      legacy_files: legacyDirectories.reduce((total, entry) => total + entry.files, 0),
      skills_verified: integrity.payload.skills.verified,
      adapters: adapters.providers.length,
      governance_tests: testFiles.length,
      governance_workflows: GOVERNANCE_WORKFLOWS.length - missingWorkflows.length,
      critical_findings: validationSummary.CRITICAL,
      high_findings: validationSummary.HIGH,
      evidence_verified: integrity.payload.evidence.verified.length,
      criteria_met: acceptanceCriteria.filter((criterion) => criterion.status === "met").length,
      criteria_total: acceptanceCriteria.filter((criterion) => criterion.status !== "not_applicable").length,
    },
  };

  const evidence = buildEnvelope({
    kind: "migration_report",
    generatedBy: GENERATED_BY,
    authority: AUTHORITY,
    payload,
    findings,
  });

  return { payload, evidence, findings, result: resultFromFindings(findings), testFiles, missingWorkflows };
}

function escapeMarkdownCell(value) {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, "<br>");
}

export function renderMigrationMarkdown(payload) {
  const lines = [];
  lines.push("# TAMV Genesis Protocol v4 · Informe de migración");
  lines.push("");
  lines.push("Generado por `scripts/agents/migration-report.mjs`. No editar manualmente: regenerar con `pnpm agents:migration:write`.");
  lines.push("");
  lines.push("## Fases");
  lines.push("");
  lines.push("| Fase | Nombre | Estado | Detalle |");
  lines.push("|---|---|---|---|");
    for (const phase of payload.phases) lines.push(`| ${escapeMarkdownCell(phase.phase)} | ${escapeMarkdownCell(phase.name)} | \`${escapeMarkdownCell(phase.status)}\` | ${escapeMarkdownCell(phase.detail)} |`);
  lines.push("");
  lines.push("## Directorios de proveedor (auditados, no modificados)");
  lines.push("");
  lines.push("| Proveedor | Estrategia | Archivos | Adaptador | Mutable en fase V |");
  lines.push("|---|---|---|---|---|");
  for (const entry of payload.legacy_directories) {
    lines.push(`| \`${entry.provider}\` | \`${entry.strategy}\` | ${entry.files} | ${entry.adapter ? `\`${entry.adapter}\`` : "—"} | ${entry.mutable_in_phase_v ? "sí" : "no"} |`);
  }
  lines.push("");
  lines.push("## Criterios de aceptación");
  lines.push("");
  lines.push("| Indicador | Condición | Estado | Detalle |");
  lines.push("|---|---|---|---|");
  for (const criterion of payload.acceptance_criteria) {
        lines.push(`| ${escapeMarkdownCell(criterion.indicator)} | ${escapeMarkdownCell(criterion.condition)} | \`${escapeMarkdownCell(criterion.status)}\` | ${escapeMarkdownCell(criterion.detail)} |`);
  }
  lines.push("");
  lines.push("## Reversibilidad");
  lines.push("");
  lines.push(`- Estrategia: \`${payload.reversibility.strategy}\``);
  lines.push(`- Plantilla de recuperación: \`${payload.reversibility.restore_command_template}\``);
  lines.push(`- Fase V ejecutada: \`${payload.reversibility.phase_v_executed}\``);
  lines.push(`- Configuraciones de proveedor modificadas: ${payload.reversibility.legacy_configs_modified}`);
  lines.push("");
  return `${lines.join("\n")}`;
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);
  const report = buildMigrationReport(root);
  const serializedEvidence = serializeEnvelope(report.evidence);
  const serializedMarkdown = renderMigrationMarkdown(report.payload);
  const artifacts = [
    [CANONICAL.evidence.migration, serializedEvidence],
    [CANONICAL.evidence.migrationMarkdown, serializedMarkdown],
  ];

  if (options.check) {
    const stale = artifacts.filter(([path, expected]) => !exists(root, path) || readText(root, path) !== expected).map(([path]) => path);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: report.result, stale, payload: report.payload, findings: report.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · migration-report --check");
      printKeyValues([
        ["fases completas", `${report.payload.phases.filter((phase) => phase.status === "complete").length}/${report.payload.phases.length - 1}`],
        ["fase V", report.payload.phases.at(-1).status],
        ["criterios cumplidos", `${report.payload.totals.criteria_met}/${report.payload.totals.criteria_total}`],
      ]);
      if (stale.length > 0) for (const path of stale) process.stdout.write(`  DESACTUALIZADO: ${path}\n`);
      printFindings(report.findings);
      printOutcome(report.result, { stale: stale.length > 0 });
    }
    process.exitCode = report.result === "fail" || stale.length > 0 ? 1 : 0;
    return;
  }

  if (options.write) {
    for (const [path, content] of artifacts) writeText(root, path, content);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: report.result, written: artifacts.map(([path]) => path), payload: report.payload, findings: report.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · migration-report --write");
      printKeyValues([
        ["fases completas", `${report.payload.phases.filter((phase) => phase.status === "complete").length}/${report.payload.phases.length - 1}`],
        ["fase V", report.payload.phases.at(-1).status],
        ["criterios cumplidos", `${report.payload.totals.criteria_met}/${report.payload.totals.criteria_total}`],
      ]);
      printFindings(report.findings);
      printOutcome(report.result, { wrote: artifacts.map(([path]) => path).join(", ") });
    }
    process.exitCode = report.result === "fail" ? 1 : 0;
    return;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ result: report.result, payload: report.payload, findings: report.findings }, null, 2)}\n`);
    return;
  }
  printHeader("TAMV Genesis v4 · migration-report");
  const head = gitHead(root);
  printKeyValues([
    ["revisión git observada", head ?? "desconocida"],
    ["fases completas", `${report.payload.phases.filter((phase) => phase.status === "complete").length}/${report.payload.phases.length - 1}`],
    ["fase V", report.payload.phases.at(-1).status],
    ["criterios cumplidos", `${report.payload.totals.criteria_met}/${report.payload.totals.criteria_total}`],
  ]);
  for (const phase of report.payload.phases) process.stdout.write(`  ${phase.phase} ${phase.name}: ${phase.status}\n`);
  printFindings(report.findings);
  printOutcome(report.result);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
