import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const experience = read("../components/hcu/hcu-experience.tsx");
const graph = read("../components/hcu/hcu-graph.tsx");
const page = read("../app/hcu/page.tsx");
const analytics = read("../components/hcu/hcu-analytics-overview.tsx");

test("HCU experience fuses both profiles into one graph and one 3D explorer", () => {
  assert.match(experience, /function mergeHcuGraphs\(/);
  assert.match(experience, /id: publicDomainId\(domain\.id\)/);
  assert.match(experience, /id: federationDomainId\(domain\.id\)/);
  assert.match(experience, /sourceAtomIds: edge\.sourceAtomIds\.map\(publicAtomId\)/);
  assert.match(experience, /sourceAtomIds: edge\.sourceAtomIds\.map\(federationAtomId\)/);
  assert.match(experience, /<HcuGraph graph=\{unifiedGraph\}/);
  // Federation model and flow view may be present as secondary, real sections; unified graph remains primary.
});

test("HCU fallback does not duplicate the federation profile as public data", () => {
  assert.match(experience, /mergeHcuGraphs\(graph, federationGraph, publicGraphAvailable\)/);
  assert.match(page, /publicGraphAvailable=\{hasPublicGraph\}/);
  assert.match(page, /simulationAtoms=\{hasPublicGraph \? undefined : \[\]\}/);
});

test("the 3D explorer no longer offers a competing 2D map toggle", () => {
  assert.match(graph, /Unified 3D field|Campo 3D unificado/);
  assert.doesNotMatch(graph, /english \? "2D scheme" : "Esquema 2D"/);
  assert.doesNotMatch(graph, /hcu-map-panel|view === "map"/);
  assert.match(graph, /view === "3d" \? <><Hcu3DCanvas/);
});

test("descriptive means stay separated by source profile", () => {
  assert.match(analytics, /meanInfluencePublic/);
  assert.match(analytics, /meanInfluenceFederation/);
  assert.match(analytics, /graph\.atoms\.filter\(\(atom\) => atom\.id\.startsWith\("public:"\)\)/);
  assert.match(analytics, /graph\.atoms\.filter\(\(atom\) => atom\.id\.startsWith\("federation:"\)\)/);
  assert.match(analytics, /no deben compararse como si compartieran una calibración común|should not be compared as though they shared a common calibration/);
});
