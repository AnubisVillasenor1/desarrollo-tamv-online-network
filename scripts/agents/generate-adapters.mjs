#!/usr/bin/env node
// Fase III (Compatibilidad): adaptadores por proveedor generados desde la fuente canónica.
// Los adaptadores viven exclusivamente bajo .agents/adapters/ y nunca reescriben
// la configuración nativa de .claude, .codex, .cursor, .opencode, etc.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assertInsideDirectory, exists, parseCliArgs, readText, resolveRoot, walkFiles, writeText } from "./lib/repo.mjs";
import { CANONICAL, loadCanonical } from "./lib/canonical.mjs";
import { createFinding } from "./lib/policy-engine.mjs";
import { printFindings, printHeader, printKeyValues } from "./lib/report.mjs";

export const GENERATED_BY = "scripts/agents/generate-adapters.mjs";

export function buildAdapters(root) {
  const canonical = loadCanonical(root);
  const providersDocument = canonical.registries.providers.document;
  const agents = [...(canonical.registries.agents.document.agents ?? [])].sort((left, right) => left.id.localeCompare(right.id));
  const skills = canonical.registries.skills.document.skills ?? [];
  const crown = canonical.policies.crown.document;
  const execution = canonical.policies.execution.document;
  const boundaries = canonical.authorityBoundaries.document;
  const sharedConfigPaths = [...(providersDocument.shared_config_paths ?? [])].sort();
  const findings = [];
  const files = new Map();
  const providers = [];

  for (const provider of providersDocument.providers ?? []) {
    if (provider.adapter?.enabled !== true) continue;
    const directory = provider.adapter.directory;
    if (typeof directory !== "string" || !directory.startsWith(`${CANONICAL.adaptersRoot}/`)) {
      findings.push(
        createFinding("ADAPTER_BOUNDARY_INVALID", "HIGH", `El adaptador de ${provider.id} apunta fuera de ${CANONICAL.adaptersRoot}/: ${directory}.`, {
          subject: `providers.${provider.id}.adapter.directory`,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
      continue;
    }
    providers.push(provider.id);
    const skillsSupported = provider.supports?.skills === true;
    const adapter = {
      schema_version: "1.0.0",
      provider: provider.id,
      display_name: provider.display_name,
      generated_by: GENERATED_BY,
      authority: [CANONICAL.agentsMd, CANONICAL.constitution, CANONICAL.authorityBoundaries, CANONICAL.policies.crown],
      write_boundary: directory,
      provider_native_config: {
        config_paths: [...(provider.config_paths ?? [])],
        shared_config_paths: sharedConfigPaths,
        modified_by_adapter: false,
      },
      compatibility: {
        supports: { ...(provider.supports ?? {}) },
        matrix: CANONICAL.compatibility.matrix,
      },
      skills: {
        supported: skillsSupported,
        canonical_root: CANONICAL.skillsRoot,
        registry: CANONICAL.registry.skills,
        registered: skills.length,
      },
      agents: agents.map((agent) => ({ id: agent.id, status: agent.status, federation: agent.federation, profile: agent.profile })),
      policies: {
        crown: CANONICAL.policies.crown,
        execution: CANONICAL.policies.execution,
        installation: CANONICAL.policies.installation,
        deployment: CANONICAL.policies.deployment,
        data_governance: CANONICAL.policies.dataGovernance,
      },
      permissions: {
        defaults: { ...(boundaries.defaults ?? {}) },
        conflict_resolution: crown.conflict_resolution?.strategy ?? "REJECT_CONFLICTING_CONFIGURATION",
        forbidden_operations: [...(execution.forbidden_operations ?? [])],
        human_approval_required: [...(boundaries.human_approval_required ?? [])],
      },
      notes: `Proyección canónica para ${provider.display_name}. El adaptador describe límites y fuentes; no modifica la configuración nativa del proveedor.`,
    };
    files.set(`${directory}/adapter.json`, `${JSON.stringify(adapter, null, 2)}\n`);
    files.set(`${directory}/INSTRUCTIONS.md`, renderInstructions({ provider, agents, skillCount: skills.length, boundaries, execution, crown }));
  }

  return { files, providers: providers.sort(), findings };
}

function renderInstructions({ provider, agents, skillCount, boundaries, execution, crown }) {
  const lines = [];
  lines.push(`# TAMV Genesis Protocol v4 · adaptador para ${provider.display_name}`);
  lines.push("");
  lines.push(`Generado por \`${GENERATED_BY}\`. No editar manualmente: regenerar con \`pnpm agents:adapters\`.`);
  lines.push("");
  lines.push("## Autoridad");
  lines.push(`- \`${CANONICAL.agentsMd}\`: contrato principal de comportamiento.`);
  lines.push(`- \`${CANONICAL.constitution}\`: constitución v4.0.0.`);
  lines.push(`- \`${CANONICAL.authorityBoundaries}\`: límites de autoridad y aprobaciones humanas.`);
  lines.push(`- \`${CANONICAL.policies.crown}\`: política CROWN por defecto (deny).`);
  lines.push("");
  lines.push("## Registro");
  lines.push(`- Agentes declarados: ${agents.map((agent) => `\`${agent.id}\` (${agent.status}, ${agent.federation})`).join(", ")}.`);
  if (provider.supports?.skills === true) {
    lines.push(`- Skills: ${skillCount} registrados en \`${CANONICAL.registry.skills}\`, fuente \`${CANONICAL.skillsRoot}\`.`);
  } else {
    lines.push(`- Skills: este proveedor no las soporta de forma nativa; \`${CANONICAL.registry.skills}\` es la referencia canónica (${skillCount} registrados).`);
  }
  const nativeConfig = provider.config_paths ?? [];
  lines.push(
    nativeConfig.length > 0
      ? `- Configuración nativa del proveedor: ${nativeConfig.map((path) => `\`${path}\``).join(", ")}. No se modifica desde este adaptador.`
      : "- Sin configuración nativa propia; la autoridad es `AGENTS.md`.",
  );
  lines.push("");
  lines.push("## Límites operativos");
  lines.push("- Instalar un skill no concede permisos (CROWN-AGENT-001).");
  lines.push(`- Ejecución por defecto: \`${boundaries.defaults?.execution ?? "deny"}\`.`);
  lines.push(`- Operaciones prohibidas: ${(execution.forbidden_operations ?? []).map((operation) => `\`${operation}\``).join(", ")}.`);
  lines.push(`- Requieren aprobación humana: ${(boundaries.human_approval_required ?? []).map((operation) => `\`${operation}\``).join(", ")}.`);
  lines.push(`- Conflictos de configuración: \`${crown.conflict_resolution?.strategy ?? "REJECT_CONFLICTING_CONFIGURATION"}\` (no se elige la opción más permisiva).`);
  lines.push("");
  return `${lines.join("\n")}`;
}

export function checkAdapters(root) {
  const { files, providers, findings } = buildAdapters(root);
  const expected = new Set(files.keys());
  const actual = new Set(walkFiles(root, CANONICAL.adaptersRoot));
  for (const [path, content] of [...files.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    if (!exists(root, path)) {
      findings.push(
        createFinding("ADAPTER_MISSING", "HIGH", `Falta el adaptador generado ${path}.`, {
          subject: path,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REGENERATE_ADAPTERS",
          requires_human_review: true,
        }),
      );
      continue;
    }
    if (readText(root, path) !== content) {
      findings.push(
        createFinding("ADAPTER_STALE", "HIGH", `El adaptador ${path} no coincide con la fuente canónica.`, {
          subject: path,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REGENERATE_ADAPTERS",
          requires_human_review: true,
        }),
      );
    }
  }
  for (const path of [...actual].sort()) {
    if (expected.has(path)) continue;
    findings.push(
      createFinding("ADAPTER_UNEXPECTED_FILE", "MEDIUM", `Archivo inesperado en ${CANONICAL.adaptersRoot}: ${path}.`, {
        subject: path,
        canonical_authority: CANONICAL.constitution,
        resolution: "REVIEW_ADAPTER_DIRECTORY",
      }),
    );
  }
  return { files, providers, findings, ok: findings.length === 0 };
}

export function writeAdapters(root) {
  const { files, findings } = buildAdapters(root);
  const written = [];
  for (const [path, content] of [...files.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    assertInsideDirectory(root, CANONICAL.adaptersRoot, path);
    writeText(root, path, content);
    written.push(path);
  }
  return { written, findings };
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);

  if (options.write) {
    const { written, findings } = writeAdapters(root);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ written, findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · generate-adapters --write");
      printKeyValues([["adaptadores escritos", written.length]]);
      for (const path of written) process.stdout.write(`  ${path}\n`);
      printFindings(findings);
    }
    process.exitCode = findings.some((finding) => ["HIGH", "CRITICAL"].includes(finding.severity)) ? 1 : 0;
    return;
  }

  const result = checkAdapters(root);
  if (options.json) {
    process.stdout.write(`${JSON.stringify({ ok: result.ok, providers: result.providers, findings: result.findings }, null, 2)}\n`);
  } else {
    printHeader("TAMV Genesis v4 · generate-adapters --check");
    printKeyValues([
      ["proveedores con adaptador", result.providers.length],
      ["archivos generados esperados", result.files.size],
    ]);
    printFindings(result.findings);
    process.stdout.write(`Resultado: ${result.ok ? "pass" : "fail"}\n`);
  }
  process.exitCode = result.ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
