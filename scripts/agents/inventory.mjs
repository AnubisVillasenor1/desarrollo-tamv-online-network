#!/usr/bin/env node
// Fase I (Descubrimiento): inventario completo de configuración de agentes.
// No modifica ninguna configuración de proveedor. Con --write solo escribe el
// manifiesto de evidencia y el registro canónico de skills.

import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exists, parseCliArgs, readText, resolveRoot, sha256File, walkFiles, writeJson, writeText } from "./lib/repo.mjs";
import { CANONICAL, buildSkillRegistry, listUnstructuredSkillEntries, loadSkillLock, loadYamlDocument } from "./lib/canonical.mjs";
import { buildEnvelope, serializeEnvelope } from "./lib/evidence.mjs";
import { createFinding, resultFromFindings } from "./lib/policy-engine.mjs";
import { printFindings, printHeader, printKeyValues, printOutcome } from "./lib/report.mjs";
import { stringifyYaml } from "./lib/yaml.mjs";

export const GENERATED_BY = "scripts/agents/inventory.mjs";
const AUTHORITY = ["genesis/constitution/genesis-protocol-v4.md", "genesis/policies/installation-policy.yaml"];

const CANONICAL_ROOTS = [
  { path: CANONICAL.agentsMd, category: "instructions" },
  { path: "genesis", category: "constitution" },
  { path: CANONICAL.registry.agents, category: "registry" },
  { path: ".agents/registry/capabilities.yaml", category: "registry" },
  { path: CANONICAL.registry.tools, category: "registry" },
  { path: CANONICAL.registry.providers, category: "registry" },
  { path: CANONICAL.compatibility.matrix, category: "registry" },
  { path: CANONICAL.compatibility.exceptions, category: "registry" },
  { path: CANONICAL.skillsRoot, category: "skills" },
  { path: CANONICAL.skillLock, category: "instructions" },
  { path: ".github/agents", category: "instructions" },
];

export function resolveInventoryRoots(root) {
  const providersDocument = loadYamlDocument(root, CANONICAL.registry.providers);
  const roots = [...CANONICAL_ROOTS];
  const seen = new Set(roots.map((entry) => entry.path));
  for (const sharedPath of providersDocument.shared_config_paths ?? []) {
    if (seen.has(sharedPath)) continue;
    seen.add(sharedPath);
    roots.push({ path: sharedPath, category: "shared_config" });
  }
  for (const provider of providersDocument.providers ?? []) {
    for (const configPath of provider.config_paths ?? []) {
      if (seen.has(configPath)) continue;
      seen.add(configPath);
      roots.push({ path: configPath, category: "provider_config", provider: provider.id });
    }
  }
  return roots;
}

export function buildInventory(root) {
  const roots = resolveInventoryRoots(root);
  const findings = [];
  const files = [];
  const rootSummaries = [];
  for (const entry of roots) {
    if (!exists(root, entry.path)) {
      findings.push(
        createFinding("PROVIDER_CONFIG_MISSING", "HIGH", `La ruta declarada ${entry.path} no existe en el repositorio.`, {
          subject: entry.path,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REVIEW_PROVIDER_CONFIGURATION",
          requires_human_review: true,
        }),
      );
      rootSummaries.push({ path: entry.path, category: entry.category, ...(entry.provider ? { provider: entry.provider } : {}), exists: false, file_count: 0 });
      continue;
    }
    const rootFiles = walkFiles(root, entry.path);
    for (const file of rootFiles) {
      files.push({ path: file, category: entry.category, sha256: sha256File(root, file), bytes: statSync(join(root, file)).size });
    }
    rootSummaries.push({
      path: entry.path,
      category: entry.category,
      ...(entry.provider ? { provider: entry.provider } : {}),
      exists: true,
      file_count: rootFiles.length,
    });
  }
  files.sort((left, right) => left.path.localeCompare(right.path));

  const lock = loadSkillLock(root);
  const skillRegistry = buildSkillRegistry(root, { lock });
  findings.push(...skillRegistry.findings);
  for (const loose of listUnstructuredSkillEntries(root)) {
    findings.push(
      createFinding("UNSTRUCTURED_SKILL_ENTRY", "LOW", `Entrada sin estructura de skill en ${loose}; no se registra como skill ni se elimina.`, {
        subject: loose,
        canonical_authority: CANONICAL.skillsRoot,
        resolution: "CLASSIFY_DURING_MIGRATION_PHASE",
      }),
    );
  }
  if (lock && lock.skills && typeof lock.skills === "object") {
    const known = new Set(skillRegistry.skills.map((skill) => skill.id));
    for (const lockId of Object.keys(lock.skills).sort()) {
      if (known.has(lockId)) continue;
      findings.push(
        createFinding("SKILL_LOCK_ORPHAN", "LOW", `skills-lock.json declara ${lockId}, ausente en ${CANONICAL.skillsRoot}.`, {
          subject: lockId,
          canonical_authority: CANONICAL.skillLock,
          resolution: "REVIEW_SKILL_LOCK",
        }),
      );
    }
  }

  const payload = {
    roots: rootSummaries,
    files,
    totals: {
      files: files.length,
      bytes: files.reduce((total, file) => total + file.bytes, 0),
    },
    skills: {
      registered: skillRegistry.skills.length,
      entry_file_present: skillRegistry.skills.filter((skill) => skill.entry_file !== null).length,
      unversioned: skillRegistry.skills.filter((skill) => skill.version === "unversioned").length,
      with_declared_permissions: skillRegistry.skills.filter((skill) => skill.required_permissions.length > 0).length,
      unstructured_entries: listUnstructuredSkillEntries(root),
    },
  };
  const skillsRegistryDocument = {
    schema_version: "1.0.0",
    registry: {
      name: "tamv-genesis-skill-registry",
      governance: "CROWN",
      evidence: "BookPI",
    },
    generated_by: GENERATED_BY,
    source_root: CANONICAL.skillsRoot,
    skills: skillRegistry.skills,
  };

  const evidence = buildEnvelope({
    kind: "inventory",
    generatedBy: GENERATED_BY,
    authority: AUTHORITY,
    payload,
    findings,
  });

  return {
    files,
    roots: rootSummaries,
    payload,
    skills: skillRegistry.skills,
    skillsRegistryYaml: stringifyYaml(skillsRegistryDocument),
    evidence,
    findings,
    result: resultFromFindings(findings),
  };
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);
  const inventory = buildInventory(root);
  const serializedEvidence = serializeEnvelope(inventory.evidence);

  if (options.check) {
    const stale = [];
    for (const [path, expected] of [
      [CANONICAL.registry.skills, inventory.skillsRegistryYaml],
      [CANONICAL.evidence.inventory, serializedEvidence],
    ]) {
      if (!exists(root, path)) stale.push(`${path} (ausente)`);
      else if (readText(root, path) !== expected) stale.push(`${path} (desactualizado)`);
    }
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: inventory.result, stale, findings: inventory.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · inventory --check");
      printKeyValues([
        ["raíces auditadas", inventory.roots.length],
        ["archivos inventariados", inventory.files.length],
        ["skills registrados", inventory.skills.length],
      ]);
      if (stale.length > 0) for (const entry of stale) process.stdout.write(`  DESACTUALIZADO: ${entry}\n`);
      printFindings(inventory.findings);
      printOutcome(inventory.result, { stale: stale.length > 0 });
    }
    process.exitCode = stale.length > 0 ? 1 : 0;
    return;
  }

  if (options.write) {
    writeText(root, CANONICAL.registry.skills, inventory.skillsRegistryYaml);
    writeJson(root, CANONICAL.evidence.inventory, inventory.evidence);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: inventory.result, written: [CANONICAL.registry.skills, CANONICAL.evidence.inventory], findings: inventory.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · inventory --write");
      printKeyValues([
        ["raíces auditadas", inventory.roots.length],
        ["archivos inventariados", inventory.files.length],
        ["skills registrados", inventory.skills.length],
      ]);
      printFindings(inventory.findings);
      printOutcome(inventory.result, { wrote: `${CANONICAL.registry.skills}, ${CANONICAL.evidence.inventory}` });
    }
    process.exitCode = inventory.result === "fail" ? 1 : 0;
    return;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ result: inventory.result, payload: inventory.payload, findings: inventory.findings }, null, 2)}\n`);
    return;
  }
  printHeader("TAMV Genesis v4 · inventory");
  printKeyValues([
    ["raíces auditadas", inventory.roots.length],
    ["archivos inventariados", inventory.files.length],
    ["skills registrados", inventory.skills.length],
    ["skills sin SKILL.md", inventory.skills.filter((skill) => skill.entry_file === null).length],
    ["skills sin versión declarada", inventory.skills.filter((skill) => skill.version === "unversioned").length],
  ]);
  printFindings(inventory.findings);
  printOutcome(inventory.result);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
