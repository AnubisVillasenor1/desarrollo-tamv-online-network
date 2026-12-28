import assert from "node:assert/strict";
import test from "node:test";

import { ATLAS_COGNITIVO_GRAPH } from "../lib/atlas/hypergraph.ts";
import { simulateAtlas } from "../lib/atlas/simulation.ts";

test("simula 2026–2050 de forma determinista para todos los nodos del hipergrafo", () => {
  const a = simulateAtlas(ATLAS_COGNITIVO_GRAPH, { seed: 42, runs: 16 });
  const b = simulateAtlas(ATLAS_COGNITIVO_GRAPH, { seed: 42, runs: 16 });
  assert.deepEqual(a, b);
  assert.equal(a.schema, "tamv.atlas.simulation/v1");
  assert.equal(a.startYear, 2026);
  assert.equal(a.endYear, 2050);
  assert.deepEqual(a.nodes, ATLAS_COGNITIVO_GRAPH.nodes.map((n) => n.id));
  for (const id of a.nodes) {
    assert.equal(a.mean[id].length, 25);
    for (let y = 0; y < 25; y += 1) {
      assert.ok(a.mean[id][y] >= 0 && a.mean[id][y] <= 1);
      assert.ok(a.p10[id][y] <= a.mean[id][y] + 1e-9 || Math.abs(a.p10[id][y] - a.mean[id][y]) < 0.2);
      assert.ok(a.p90[id][y] >= a.p10[id][y]);
    }
  }
  assert.match(a.note, /no son predicciones empíricas/);
});

test("otra semilla produce una sensibilidad distinta y un grafo enorme falla cerrado", () => {
  const a = simulateAtlas(ATLAS_COGNITIVO_GRAPH, { seed: 1, runs: 12 });
  const c = simulateAtlas(ATLAS_COGNITIVO_GRAPH, { seed: 2, runs: 12 });
  assert.notDeepEqual(a.mean, c.mean);
  const huge = { schema: "tamv-atlas-hypergraph/v1", nodes: Array.from({ length: 513 }, (_, i) => ({ id: `n${i}`, label: "x", domain: "d" })), edges: [] };
  assert.throws(() => simulateAtlas(huge), /ATLAS_SIMULATION_TOO_LARGE/);
});
