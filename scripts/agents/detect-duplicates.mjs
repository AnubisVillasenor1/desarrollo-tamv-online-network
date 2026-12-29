#!/usr/bin/env node
// Fase I (Descubrimiento): clasificación de configuraciones duplicadas.
// CROWN-MIGRATION-001: este script nunca elimina ni modifica configuraciones.
// Cada duplicado se clasifica y se le asigna una resolución que exige revisión humana.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exists, hashTree, isDirectory, parseCliArgs, readText, resolveRoot, sha256, walkFiles, writeJson } from "./lib/repo.mjs";
import { CANONICAL, listSkillDirectories, loadCanonical } from "./lib/canonical.mjs";
import { buildEnvelope, serializeEnvelope } from "./lib/evidence.mjs";
import { createFinding, evaluateMcpConflicts, extractMcpServers, resultFromFindings } from "./lib/policy-engine.mjs";
import { printFindings, printHeader, printKeyValues, printOutcome } from "./lib/report.mjs";

export const GENERATED_BY = "scripts/agents/detect-duplicates.mjs";
const AUTHORITY = ["genesis/constitution/genesis-protocol-v4.md", "genesis/constitution/architectural-invariants.yaml"];

function skillDigest(root, skillRoot, skillId) {
  return hashTree(root, `${skillRoot}/${skillId}`);
}

export function detectDuplicates(root) {
  const canonical = loadCanonical(root);
  const findings = [];
  const groups = [];

  const installationPolicy = canonical.policies.installation.document;
  const canonicalSkillsRoot = installationPolicy.skills.canonical_root;
  const canonicalIds = listSkillDirectories(root, canonicalSkillsRoot);

  for (const mirror of installationPolicy.skills.mirrors ?? []) {
    const mirrorRoot = mirror.root;
    if (!exists(root, mirrorRoot)) {
      findings.push(
        createFinding("SKILL_MIRROR_MISSING", "MEDIUM", `El espejo declarado ${mirrorRoot} no existe.`, {
          subject: mirrorRoot,
          canonical_authority: CANONICAL.policies.installation,
          resolution: "REVIEW_SKILL_MIRROR",
          requires_human_review: true,
        }),
      );
      continue;
    }
    const mirrorIds = listSkillDirectories(root, mirrorRoot);
    const identical = [];
    const divergent = [];
    const mirrorOnly = [];
    for (const id of mirrorIds) {
      if (!canonicalIds.includes(id)) {
        mirrorOnly.push(id);
        continue;
      }
      const canonicalDigest = skillDigest(root, canonicalSkillsRoot, id);
      const mirrorDigest = skillDigest(root, mirrorRoot, id);
      if (canonicalDigest.digest === mirrorDigest.digest) identical.push(id);
      else divergent.push(id);
    }
    groups.push({
      id: `skills_mirror:${mirrorRoot}`,
      classification: divergent.length === 0 ? "identical_copy" : "divergent_copy",
      canonical: canonicalSkillsRoot,
      mirror: mirrorRoot,
      counts: { mirror_skills: mirrorIds.length, identical: identical.length, divergent: divergent.length, mirror_only: mirrorOnly.length },
      strategy: mirror.strategy,
    });
    findings.push(
      createFinding(
        "SKILL_MIRROR_DUPLICATE",
        "LOW",
        `${mirrorRoot} replica ${identical.length} skills idénticos de ${canonicalSkillsRoot}; no se elimina (CROWN-MIGRATION-001).`,
        {
          subject: mirrorRoot,
          canonical_authority: CANONICAL.policies.installation,
          resolution: "KEEP_MIRROR_UNTIL_CONSUMER_MIGRATES",
          requires_human_review: true,
        },
      ),
    );
    for (const id of divergent) {
      findings.push(
        createFinding("SKILL_MIRROR_DIVERGENT", "HIGH", `El skill ${id} difiere entre ${canonicalSkillsRoot} y ${mirrorRoot}.`, {
          subject: `${mirrorRoot}/${id}`,
          canonical_authority: canonicalSkillsRoot,
          resolution: "REVIEW_DIVERGENT_COPY",
          requires_human_review: true,
        }),
      );
    }
    for (const id of mirrorOnly) {
      findings.push(
        createFinding("SKILL_MIRROR_EXTRA", "MEDIUM", `El skill ${id} existe en ${mirrorRoot} y no en ${canonicalSkillsRoot}.`, {
          subject: `${mirrorRoot}/${id}`,
          canonical_authority: canonicalSkillsRoot,
          resolution: "REVIEW_MIRROR_ONLY_SKILL",
          requires_human_review: true,
        }),
      );
    }
  }

  const mcpDocuments = [];
  for (const mcpPath of [".mcp.json", ".cursor/mcp.json"]) {
    if (!exists(root, mcpPath)) continue;
    try {
      const document = JSON.parse(readText(root, mcpPath));
      const servers = extractMcpServers(document);
      if (servers) mcpDocuments.push({ path: mcpPath, servers });
    } catch {
      findings.push(
        createFinding("CONFIG_UNREADABLE", "HIGH", `No se pudo interpretar ${mcpPath}.`, {
          subject: mcpPath,
          canonical_authority: ".mcp.json",
          resolution: "REVIEW_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
  }
  const mcpConflicts = evaluateMcpConflicts(mcpDocuments);
  findings.push(...mcpConflicts);
  const mcpDuplicates = [];
  const serverPaths = new Map();
  for (const document of mcpDocuments) {
    for (const name of Object.keys(document.servers)) {
      if (!serverPaths.has(name)) serverPaths.set(name, []);
      serverPaths.get(name).push(document.path);
    }
  }
  for (const [name, paths] of [...serverPaths.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    if (paths.length < 2) continue;
    mcpDuplicates.push({ server: name, paths, classification: "duplicate_declaration" });
    findings.push(
      createFinding("MCP_DECLARATION_DUPLICATE", "LOW", `El servidor MCP ${name} está declarado en ${paths.join(", ")}; consolidación candidata sujeta a revisión humana.`, {
        subject: `mcpServers.${name}`,
        canonical_authority: ".mcp.json",
        resolution: "CANDIDATE_CONSOLIDATION_HUMAN_REVIEW",
        requires_human_review: true,
      }),
    );
  }

  const hookFiles = new Set();
  for (const provider of canonical.registries.providers.document.providers ?? []) {
    for (const configPath of provider.config_paths ?? []) {
      if (configPath.endsWith(".json") && exists(root, configPath)) hookFiles.add(configPath);
    }
  }
  if (exists(root, ".github/hooks")) {
    for (const file of walkFiles(root, ".github/hooks")) if (file.endsWith(".json")) hookFiles.add(file);
  }
  const commandOccurrences = new Map();
  for (const hookFile of [...hookFiles].sort()) {
    let document;
    try {
      document = JSON.parse(readText(root, hookFile));
    } catch {
      findings.push(
        createFinding("HOOK_CONFIG_UNREADABLE", "MEDIUM", `No se pudo interpretar la configuración de hooks ${hookFile}.`, {
          subject: hookFile,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REVIEW_PROVIDER_CONFIGURATION",
        }),
      );
      continue;
    }
    for (const command of collectHookCommands(document)) {
      if (!commandOccurrences.has(command)) commandOccurrences.set(command, new Set());
      commandOccurrences.get(command).add(hookFile);
    }
  }
  const duplicatedCommands = [...commandOccurrences.entries()]
    .filter(([, files]) => files.size > 1)
    .map(([command, files]) => ({ command, files: [...files].sort() }))
    .sort((left, right) => left.command.localeCompare(right.command));
  for (const entry of duplicatedCommands) {
    findings.push(
      createFinding("HOOK_COMMAND_DUPLICATE", "LOW", `El comando de hook aparece en ${entry.files.join(", ")}: ${entry.command.slice(0, 160)}`, {
        subject: entry.files.join(","),
        canonical_authority: CANONICAL.registry.providers,
        resolution: "PROVIDER_SPECIFIC_DO_NOT_MERGE",
        requires_human_review: true,
      }),
    );
  }

  const workflowComparison = compareParallelDirectories(root, ".github/workflows", ".depot/workflows", "WORKFLOW_VARIANT");
  const actionComparison = compareParallelDirectories(root, ".github/actions", ".depot/actions", "ACTION_VARIANT");
  findings.push(...workflowComparison.findings, ...actionComparison.findings);
  groups.push(
    {
      id: "workflows:.github+depot",
      classification: workflowComparison.identical > 0 ? "partially_identical" : "parallel_variant",
      canonical: ".github/workflows",
      mirror: ".depot/workflows",
      counts: { compared: workflowComparison.compared, identical: workflowComparison.identical, divergent: workflowComparison.divergent, depot_only: workflowComparison.onlyMirror },
    },
    {
      id: "actions:.github+depot",
      classification: actionComparison.compared === 0 ? "no_overlap" : actionComparison.divergent > 0 ? "parallel_variant" : "identical_copy",
      canonical: ".github/actions",
      mirror: ".depot/actions",
      counts: { compared: actionComparison.compared, identical: actionComparison.identical, divergent: actionComparison.divergent, depot_only: actionComparison.onlyMirror },
    },
  );

  const duplicatesIdentified = findings.filter((finding) =>
    ["SKILL_MIRROR_DUPLICATE", "SKILL_MIRROR_DIVERGENT", "SKILL_MIRROR_EXTRA", "MCP_DECLARATION_DUPLICATE", "HOOK_COMMAND_DUPLICATE", "WORKFLOW_VARIANT_DIVERGENT", "WORKFLOW_VARIANT_IDENTICAL", "ACTION_VARIANT_DIVERGENT", "ACTION_VARIANT_IDENTICAL"].includes(finding.code),
  ).length;

  const payload = {
    groups,
    mcp_duplicates: mcpDuplicates,
    hooks: { files_scanned: [...hookFiles].sort(), duplicated_commands: duplicatedCommands.length },
    totals: {
      duplicates_identified: duplicatesIdentified,
      removable_without_review: 0,
      policy: "CROWN-MIGRATION-001",
    },
  };

  const evidence = buildEnvelope({
    kind: "duplicate_report",
    generatedBy: GENERATED_BY,
    authority: AUTHORITY,
    payload,
    findings,
  });

  return { groups, payload, evidence, findings, result: resultFromFindings(findings) };
}

function compareParallelDirectories(root, canonicalDir, mirrorDir, codePrefix) {
  const findings = [];
  const result = { compared: 0, identical: 0, divergent: 0, onlyMirror: 0, findings };
  if (!exists(root, mirrorDir)) return result;
  const mirrorFiles = walkFiles(root, mirrorDir);
  const mirrorTopLevel = new Set(mirrorFiles.map((file) => `${mirrorDir}/${file.slice(mirrorDir.length + 1).split("/")[0]}`));
  for (const mirrorEntry of [...mirrorTopLevel].sort()) {
    const name = mirrorEntry.slice(mirrorDir.length + 1);
    const canonicalEntry = `${canonicalDir}/${name}`;
    if (!exists(root, canonicalEntry)) {
      result.onlyMirror += 1;
      continue;
    }
    const canonicalIsDirectory = isDirectory(root, canonicalEntry);
    const canonicalDigest = canonicalIsDirectory ? hashTree(root, canonicalEntry).digest : sha256(readText(root, canonicalEntry));
    const mirrorDigest = canonicalIsDirectory ? hashTree(root, mirrorEntry).digest : sha256(readText(root, mirrorEntry));
    result.compared += 1;
    if (canonicalDigest === mirrorDigest) {
      result.identical += 1;
      findings.push(
        createFinding(`${codePrefix}_IDENTICAL`, "LOW", `${mirrorEntry} es idéntico a ${canonicalEntry}; espejo conservado sin eliminar.`, {
          subject: mirrorEntry,
          canonical_authority: canonicalEntry,
          resolution: "KEEP_UNTIL_CONSUMER_MIGRATES",
          requires_human_review: true,
        }),
      );
      continue;
    }
    result.divergent += 1;
    findings.push(
      createFinding(`${codePrefix}_DIVERGENT`, "MEDIUM", `${mirrorEntry} difiere de ${canonicalEntry}; dos copias paralelas pueden derivar.`, {
        subject: mirrorEntry,
        canonical_authority: canonicalEntry,
        resolution: "HUMAN_REVIEW_BEFORE_CONSOLIDATION",
        requires_human_review: true,
      }),
    );
  }
  return result;
}

function collectHookCommands(value, collected = new Set()) {
  if (typeof value === "string") return collected;
  if (Array.isArray(value)) {
    for (const entry of value) collectHookCommands(entry, collected);
    return collected;
  }
  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      if ((key === "command" || key === "bash") && typeof entry === "string") {
        collected.add(entry.trim().replace(/\s+/gu, " "));
        continue;
      }
      collectHookCommands(entry, collected);
    }
  }
  return collected;
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);
  const report = detectDuplicates(root);
  const serialized = serializeEnvelope(report.evidence);

  if (options.check) {
    const stale = !exists(root, CANONICAL.evidence.duplicates) || readText(root, CANONICAL.evidence.duplicates) !== serialized;
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: report.result, stale, totals: report.payload.totals, findings: report.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · detect-duplicates --check");
      printKeyValues([
        ["duplicados identificados", report.payload.totals.duplicates_identified],
        ["eliminables sin revisión", report.payload.totals.removable_without_review],
        ["informe", stale ? "DESACTUALIZADO" : "actualizado"],
      ]);
      printFindings(report.findings);
      printOutcome(report.result, { stale });
    }
    process.exitCode = stale ? 1 : 0;
    return;
  }

  if (options.write) {
    writeJson(root, CANONICAL.evidence.duplicates, report.evidence);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: report.result, written: CANONICAL.evidence.duplicates, findings: report.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · detect-duplicates --write");
      printKeyValues([
        ["duplicados identificados", report.payload.totals.duplicates_identified],
        ["eliminables sin revisión", report.payload.totals.removable_without_review],
      ]);
      printFindings(report.findings);
      printOutcome(report.result, { wrote: CANONICAL.evidence.duplicates });
    }
    process.exitCode = report.result === "fail" ? 1 : 0;
    return;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ result: report.result, payload: report.payload, findings: report.findings }, null, 2)}\n`);
    return;
  }
  printHeader("TAMV Genesis v4 · detect-duplicates");
  for (const group of report.groups) process.stdout.write(`  ${group.id}: ${JSON.stringify(group.counts)}\n`);
  printFindings(report.findings);
  printOutcome(report.result);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
