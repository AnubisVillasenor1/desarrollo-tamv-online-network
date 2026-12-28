#!/usr/bin/env node
// Fase I (Descubrimiento): grafo de dependencias de configuración.
// Responde quién consume cada configuración antes de plantear cualquier migración.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exists, parseCliArgs, readText, resolveRoot, walkFiles, writeJson } from "./lib/repo.mjs";
import { CANONICAL, loadYamlDocument } from "./lib/canonical.mjs";
import { buildEnvelope, serializeEnvelope } from "./lib/evidence.mjs";
import { createFinding, resultFromFindings } from "./lib/policy-engine.mjs";
import { printFindings, printHeader, printKeyValues, printOutcome } from "./lib/report.mjs";

export const GENERATED_BY = "scripts/agents/dependency-graph.mjs";
const AUTHORITY = ["genesis/constitution/genesis-protocol-v4.md", "genesis/constitution/authority-boundaries.yaml"];

const CONSUMER_GLOBS = [
  { label: "workflows", path: ".github/workflows" },
  { label: "actions", path: ".github/actions" },
  { label: "depot", path: ".depot" },
  { label: "captain", path: ".captain" },
  { label: "rwx", path: ".rwx" },
  { label: "octopus", path: ".octopus" },
];

function consumerFiles(root) {
  const collected = [];
  for (const consumer of CONSUMER_GLOBS) {
    if (!exists(root, consumer.path)) continue;
    for (const file of walkFiles(root, consumer.path)) collected.push({ file, label: consumer.label });
  }
  if (exists(root, "package.json")) collected.push({ file: "package.json", label: "package" });
  if (exists(root, "next.config.mjs")) collected.push({ file: "next.config.mjs", label: "framework" });
  return collected;
}

export function buildDependencyGraph(root) {
  const providersDocument = loadYamlDocument(root, CANONICAL.registry.providers);
  const agentsDocument = loadYamlDocument(root, CANONICAL.registry.agents);
  const toolsDocument = loadYamlDocument(root, CANONICAL.registry.tools);
  const exceptionsDocument = loadYamlDocument(root, CANONICAL.compatibility.exceptions);
  const federationModel = loadYamlDocument(root, CANONICAL.federationModel);

  const findings = [];
  const nodes = new Map();
  const edges = [];
  const addNode = (path, kind) => {
    if (!nodes.has(path)) nodes.set(path, { id: path, kind, exists: exists(root, path) });
    return nodes.get(path);
  };
  const addEdge = (from, to, relation) => {
    edges.push({ from, to, relation });
  };

  addNode(CANONICAL.registry.agents, "registry");
  addNode(CANONICAL.registry.providers, "registry");
  addNode(CANONICAL.registry.tools, "registry");
  addNode(CANONICAL.compatibility.exceptions, "registry");

  const referenceTargets = new Set();
  const registerTarget = (path, kind) => {
    const node = addNode(path, kind);
    referenceTargets.add(path);
    return node;
  };

  for (const policyPath of Object.values(CANONICAL.policies)) registerTarget(policyPath, "policy");
  registerTarget(CANONICAL.invariants, "constitution");
  registerTarget(CANONICAL.authorityBoundaries, "constitution");
  registerTarget(CANONICAL.federationModel, "constitution");
  registerTarget(CANONICAL.agentsMd, "instructions");
  registerTarget(CANONICAL.skillsRoot, "skills");
  registerTarget(CANONICAL.registry.skills, "registry");

  for (const sharedPath of providersDocument.shared_config_paths ?? []) registerTarget(sharedPath, "shared_config");
  for (const provider of providersDocument.providers ?? []) {
    for (const configPath of provider.config_paths ?? []) {
      const node = registerTarget(configPath, "provider_config");
      addEdge(CANONICAL.registry.providers, configPath, "declares_config");
      if (!node.exists) {
        findings.push(
          createFinding("DANGLING_REFERENCE", "HIGH", `providers.yaml declara ${provider.id} → ${configPath}, que no existe.`, {
            subject: configPath,
            canonical_authority: CANONICAL.registry.providers,
            resolution: "REVIEW_PROVIDER_CONFIGURATION",
            requires_human_review: true,
          }),
        );
      }
    }
    if (provider.adapter?.enabled === true && provider.adapter?.directory) {
      addNode(provider.adapter.directory, "adapter");
      addEdge(CANONICAL.registry.providers, provider.adapter.directory, "declares_adapter");
    }
  }

  for (const agent of agentsDocument.agents ?? []) {
    if (agent.profile) {
      addNode(agent.profile, "instructions");
      addEdge(CANONICAL.registry.agents, agent.profile, "profile");
      if (!exists(root, agent.profile)) {
        findings.push(
          createFinding("MISSING_AGENT_PROFILE", "HIGH", `El agente ${agent.id} referencia un perfil inexistente: ${agent.profile}.`, {
            subject: agent.profile,
            canonical_authority: CANONICAL.registry.agents,
            resolution: "REVIEW_AGENT_PROFILE",
            requires_human_review: true,
          }),
        );
      }
    }
    if (agent.governance?.policy) {
      addEdge(CANONICAL.registry.agents, agent.governance.policy, "governance_policy");
      if (!exists(root, agent.governance.policy)) {
        findings.push(
          createFinding("MISSING_POLICY", "CRITICAL", `El agente ${agent.id} referencia una política inexistente: ${agent.governance.policy}.`, {
            subject: agent.governance.policy,
            canonical_authority: CANONICAL.registry.agents,
            resolution: "REJECT_CONFLICTING_CONFIGURATION",
            requires_human_review: true,
          }),
        );
      }
    }
  }

  for (const tool of toolsDocument.tools ?? []) {
    if (tool.kind !== "script" && tool.kind !== "skill") continue;
    addEdge(CANONICAL.registry.tools, tool.entry, "tool_entry");
    if (!exists(root, tool.entry)) {
      findings.push(
        createFinding("DANGLING_REFERENCE", "HIGH", `tools.yaml declara ${tool.id} → ${tool.entry}, que no existe.`, {
          subject: tool.entry,
          canonical_authority: CANONICAL.registry.tools,
          resolution: "REVIEW_TOOL_REGISTRY",
          requires_human_review: true,
        }),
      );
    }
  }

  for (const exception of exceptionsDocument.exceptions ?? []) {
    addEdge(CANONICAL.compatibility.exceptions, exception.subject, "exception_subject");
    if (!exists(root, exception.subject)) {
      findings.push(
        createFinding("MISSING_EXCEPTION_SUBJECT", "HIGH", `La excepción ${exception.id} protege ${exception.subject}, que no existe.`, {
          subject: exception.subject,
          canonical_authority: CANONICAL.compatibility.exceptions,
          resolution: "REVIEW_COMPATIBILITY_EXCEPTION",
          requires_human_review: true,
        }),
      );
    }
  }

  addEdge(CANONICAL.federationModel, federationModel.canonical_source, "federation_source");
  if (!exists(root, federationModel.canonical_source)) {
    findings.push(
      createFinding("MISSING_CANONICAL_SOURCE", "CRITICAL", `federation-model.yaml referencia ${federationModel.canonical_source}, que no existe.`, {
        subject: federationModel.canonical_source,
        canonical_authority: CANONICAL.federationModel,
        resolution: "REJECT_CONFLICTING_CONFIGURATION",
        requires_human_review: true,
      }),
    );
  }

  const consumers = consumerFiles(root);
  for (const consumer of consumers) {
    const text = readText(root, consumer.file);
    for (const target of [...referenceTargets].sort()) {
      if (!text.includes(target)) continue;
      addEdge(consumer.file, target, "references");
    }
  }

  const sortedNodes = [...nodes.values()].sort((left, right) => left.id.localeCompare(right.id));
  const seenEdges = new Set();
  const sortedEdges = edges
    .filter((edge) => {
      const key = `${edge.from}\u0000${edge.to}\u0000${edge.relation}`;
      if (seenEdges.has(key)) return false;
      seenEdges.add(key);
      return true;
    })
    .sort((left, right) => `${left.from}\u0000${left.to}\u0000${left.relation}`.localeCompare(`${right.from}\u0000${right.to}\u0000${right.relation}`));

  const inbound = new Map();
  for (const edge of sortedEdges) {
    inbound.set(edge.to, (inbound.get(edge.to) ?? 0) + 1);
  }

  const payload = {
    nodes: sortedNodes,
    edges: sortedEdges,
    inbound_reference_counts: Object.fromEntries([...inbound.entries()].sort(([left], [right]) => left.localeCompare(right))),
    totals: { nodes: sortedNodes.length, edges: sortedEdges.length },
    consumers: {
      files_scanned: consumers.length,
      by_kind: consumers.reduce((accumulator, consumer) => {
        accumulator[consumer.label] = (accumulator[consumer.label] ?? 0) + 1;
        return accumulator;
      }, {}),
    },
  };

  const evidence = buildEnvelope({
    kind: "dependency_graph",
    generatedBy: GENERATED_BY,
    authority: AUTHORITY,
    payload,
    findings,
  });

  return { nodes: sortedNodes, edges: sortedEdges, consumers, payload, evidence, findings, result: resultFromFindings(findings) };
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);
  const graph = buildDependencyGraph(root);
  const serialized = serializeEnvelope(graph.evidence);

  if (options.check) {
    const stale = !exists(root, CANONICAL.evidence.dependencyGraph) || readText(root, CANONICAL.evidence.dependencyGraph) !== serialized;
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: graph.result, stale, totals: graph.payload.totals, findings: graph.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · dependency-graph --check");
      printKeyValues([
        ["nodos", graph.payload.totals.nodes],
        ["aristas", graph.payload.totals.edges],
        ["consumidores escaneados", graph.consumers.length],
        ["manifiesto", stale ? "DESACTUALIZADO" : "actualizado"],
      ]);
      printFindings(graph.findings);
      printOutcome(graph.result, { stale });
    }
    process.exitCode = stale ? 1 : 0;
    return;
  }

  if (options.write) {
    writeJson(root, CANONICAL.evidence.dependencyGraph, graph.evidence);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: graph.result, written: CANONICAL.evidence.dependencyGraph, findings: graph.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · dependency-graph --write");
      printKeyValues([
        ["nodos", graph.payload.totals.nodes],
        ["aristas", graph.payload.totals.edges],
        ["consumidores escaneados", graph.consumers.length],
      ]);
      printFindings(graph.findings);
      printOutcome(graph.result, { wrote: CANONICAL.evidence.dependencyGraph });
    }
    process.exitCode = graph.result === "fail" ? 1 : 0;
    return;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ result: graph.result, payload: graph.payload, findings: graph.findings }, null, 2)}\n`);
    return;
  }
  printHeader("TAMV Genesis v4 · dependency-graph");
  printKeyValues([
    ["nodos", graph.payload.totals.nodes],
    ["aristas", graph.payload.totals.edges],
    ["consumidores escaneados", graph.consumers.length],
  ]);
  const sample = graph.edges.filter((edge) => edge.relation === "references").slice(0, 12);
  process.stdout.write("Muestra de referencias desde consumidores:\n");
  for (const edge of sample) process.stdout.write(`  ${edge.from} → ${edge.to}\n`);
  printFindings(graph.findings);
  printOutcome(graph.result);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
