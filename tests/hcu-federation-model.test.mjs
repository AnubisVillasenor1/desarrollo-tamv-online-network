import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { getHcuFederationModel, validateHcuFederationSeed } from "../lib/hcu/federation-model.ts";
import { simulationSchema } from "../lib/validation.ts";

const readJson = (path) => JSON.parse(readFileSync(resolve(process.cwd(), path), "utf8"));

const canonicalDomains = [
  "Identidad y confianza",
  "Conocimiento e investigación",
  "Gobernanza y responsabilidad",
  "Inteligencia artificial",
  "Aprendizaje y academia",
  "Economía y participación",
  "Territorio y comunidad",
];

test("the simulation API keeps backward-compatible public-graph default when profile is omitted", () => {
  const parsed = simulationSchema.parse({
    scenario: "baseline", startYear: 2026, endYear: 2030, seed: 42, mcRuns: 20,
    shocks: [], quarantine: [],
  });
  assert.equal(parsed.modelProfile, "public-graph-v1");
});

test("HCU exposes exactly seven canonical federation simulation domains", () => {
  const graph = getHcuFederationModel();
  assert.deepEqual(graph.domains.map((domain) => domain.nameEs), canonicalDomains);
  assert.equal(graph.domains.length, 7);
  assert.equal(graph.atoms.length, 21);
  assert.equal(graph.edges.length, 21);
  const domainById = new Map(graph.domains.map((domain) => [domain.id, domain]));
  const atomById = new Map(graph.atoms.map((atom) => [atom.id, atom]));
  const crossDomainEdges = graph.edges.filter((edge) => edge.sourceAtomIds.some((sourceId) => edge.targetAtomIds.some((targetId) => atomById.get(sourceId)?.domainId !== atomById.get(targetId)?.domainId)));
  assert.equal(crossDomainEdges.length, 7);
  assert.deepEqual(new Set(crossDomainEdges.flatMap((edge) => [...edge.sourceAtomIds, ...edge.targetAtomIds].map((atomId) => domainById.get(atomById.get(atomId).domainId)?.nameEs))).size, 7);
  for (const domain of graph.domains) {
    assert.equal(graph.atoms.filter((atom) => atom.domainId === domain.id).length, 3, domain.nameEs);
  }
});

test("every simulated atom and relationship has bounded, traceable, non-empirical status", () => {
  const graph = getHcuFederationModel();
  const atomIds = new Set(graph.atoms.map((atom) => atom.id));
  assert.equal(atomIds.size, graph.atoms.length);
  assert.ok(graph.atoms.every((atom) => atom.isProvisional === true));
  assert.ok(graph.atoms.every((atom) => [atom.influenceX, atom.riskY, atom.evidenceZ].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)));
  assert.ok(graph.edges.every((edge) => edge.evidenceStatus.includes("synthetic-hypothesis")));
  assert.ok(graph.edges.every((edge) => [...edge.sourceAtomIds, ...edge.targetAtomIds].every((id) => atomIds.has(id))));
  assert.ok(graph.edges.every((edge) => edge.sourceUrl === null));
  assert.equal(graph.domains.find((domain) => domain.nameEs === "Economía y participación")?.id, "hcu-fed-economy-participation");
});

test("historical six-domain hub seed remains a separate record and is not silently rewritten", () => {
  const historical = readJson("data/seed/hcu-graph.json");
  const federation = readJson("data/seed/hcu-federation-model.json");
  assert.equal(historical.hcu_domains.length, 6);
  assert.equal(federation.domains.length, 7);
  assert.equal(federation.historicalSeedPath, "data/seed/hcu-graph.json");
  assert.equal(federation.historicalSeedDomainCount, 6);
});

test("federation seed rejects a removed domain or a non-provisional atom", () => {
  const original = readJson("data/seed/hcu-federation-model.json");
  assert.throws(() => validateHcuFederationSeed({ ...original, domains: original.domains.slice(0, 6) }), /exactly seven domains/);
  const invalidAtom = structuredClone(original);
  invalidAtom.atoms[0].isProvisional = false;
  assert.throws(() => validateHcuFederationSeed(invalidAtom), /marked provisional/);
  const incompleteRelationships = structuredClone(original);
  incompleteRelationships.hyperedges.pop();
  assert.throws(() => validateHcuFederationSeed(incompleteRelationships), /exactly 21 relationships/);
  const missingCrossDomainLink = structuredClone(original);
  missingCrossDomainLink.hyperedges = missingCrossDomainLink.hyperedges.filter((edge) => edge.id !== "fed-edge-21");
  // Removing a cross-domain link must fail even if its atom endpoints remain present.
  assert.throws(() => validateHcuFederationSeed(missingCrossDomainLink), /exactly 21 relationships/);
  const internalizedCrossLink = structuredClone(original);
  const edge = internalizedCrossLink.hyperedges.find((item) => item.id === "fed-edge-21");
  edge.sourceAtomIds = ["fed-id-verifiable-credentials"];
  edge.targetAtomIds = ["fed-id-identity-recovery"];
  assert.throws(() => validateHcuFederationSeed(internalizedCrossLink), /seven cross-federation relationships/);
});

test("the seven-federation profile is reachable from the HCU page and graph API", () => {
  const page = readFileSync(resolve(process.cwd(), "app/hcu/page.tsx"), "utf8");
  const graphRoute = readFileSync(resolve(process.cwd(), "app/api/v1/hcu/graph/route.ts"), "utf8");
  const simulationRoute = readFileSync(resolve(process.cwd(), "app/api/v1/hcu/simulate/route.ts"), "utf8");
  const simulator = readFileSync(resolve(process.cwd(), "components/hcu/hcu-simulator.tsx"), "utf8");
  const experience = readFileSync(resolve(process.cwd(), "components/hcu/hcu-experience.tsx"), "utf8");
  assert.match(page, /getHcuFederationModel/);
  assert.match(page, /federationGraph=\{federationGraph\}/);
  assert.match(graphRoute, /searchParams\.get\("profile"\)/);
  assert.match(graphRoute, /getHcuFederationModel/);
  assert.match(graphRoute, /modelProfile: useFederationProfile/);
  assert.match(simulationRoute, /input\.modelProfile === "federations-v1"/);
  assert.match(simulationRoute, /modelProfile: input\.modelProfile/);
  assert.match(simulator, /value=\{modelProfile\}/);
  assert.match(simulator, /body: JSON\.stringify\(\{ modelProfile,/);
  assert.match(simulator, /setQuarantine\(\[\]\)/);
  assert.match(simulator, /onChange=\{\(event\) => changeModelProfile\(event\.target\.value as ModelProfile\)\}/);
  assert.match(experience, /function mergeHcuGraphs\(/);
  assert.match(experience, /id: federationDomainId\(domain\.id\)/);
  assert.match(experience, /id: federationAtomId\(atom\.id\)/);
  assert.match(experience, /<HcuGraph graph=\{unifiedGraph\}/);
  assert.match(experience, /Source: synthetic federation profile \(provisional hypothesis\)/);
  assert.match(experience, /<HcuSimulator key=\{simulationProfile\}/);
});

test("the graph integrity digest binds the selected graph profile", () => {
  const graphRoute = readFileSync(resolve(process.cwd(), "app/api/v1/hcu/graph/route.ts"), "utf8");
  const simulationRoute = readFileSync(resolve(process.cwd(), "app/api/v1/hcu/simulate/route.ts"), "utf8");
  assert.match(graphRoute, /modelProfile: useFederationProfile \? "federations-v1" : "public-graph-v1"/);
  assert.match(simulationRoute, /modelProfile: input\.modelProfile,[\s\S]*?domains:/);
});
