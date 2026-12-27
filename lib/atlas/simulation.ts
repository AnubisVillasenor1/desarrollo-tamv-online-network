/**
 * Simulación exploratoria del Atlas Cognitivo (2026–2050).
 *
 * Modelo determinista sobre el hipergrafo: la activación de cada nodo crece
 * por sus hiperaristas entrantes con saturación y decaimiento. Es análisis de
 * sensibilidad del modelo, no una predicción empírica ni un intervalo de
 * confianza. La misma función alimenta la API y las pruebas.
 */
import type { Hypergraph } from "./hypergraph.ts";

export const SIM_START_YEAR = 2026;
export const SIM_END_YEAR = 2050;
export const SIM_DEFAULT_SEED = 20261227;

export interface AtlasSimulationOptions {
  seed?: number;
  runs?: number;
  startYear?: number;
  endYear?: number;
}

export interface AtlasSimulationResult {
  schema: "tamv.atlas.simulation/v1";
  seed: number;
  runs: number;
  startYear: number;
  endYear: number;
  nodes: string[];
  mean: Record<string, number[]>;
  p10: Record<string, number[]>;
  p90: Record<string, number[]>;
  note: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulateAtlas(graph: Hypergraph, options: AtlasSimulationOptions = {}): AtlasSimulationResult {
  if (graph.nodes.length > 512 || graph.edges.length > 2048) throw new Error("ATLAS_SIMULATION_TOO_LARGE");
  const seed = Math.floor(options.seed ?? SIM_DEFAULT_SEED);
  const runs = Math.max(8, Math.min(256, Math.floor(options.runs ?? 64)));
  const startYear = Math.max(SIM_START_YEAR, Math.min(SIM_END_YEAR, Math.floor(options.startYear ?? SIM_START_YEAR)));
  const endYear = Math.max(startYear, Math.min(SIM_END_YEAR, Math.floor(options.endYear ?? SIM_END_YEAR)));
  const years = endYear - startYear + 1;
  const index = new Map(graph.nodes.map((node, i) => [node.id, i]));
  const random = mulberry32(seed);
  const last = graph.nodes.length - 1;
  const trajectories: number[][][] = [];

  for (let run = 0; run < runs; run += 1) {
    const weights = graph.edges.map((edge) => ({
      from: edge.from.map((id) => index.get(id)).filter((v): v is number => v !== undefined),
      to: edge.to.map((id) => index.get(id)).filter((v): v is number => v !== undefined),
      weight: 0.18 + random() * 0.12,
    }));
    let state = graph.nodes.map((_, i) => 0.25 + 0.45 * (i / Math.max(1, last)) + random() * 0.1);
    const series: number[][] = [];
    for (let year = 0; year < years; year += 1) {
      const next = state.map((_value, i) => {
        let incoming = 0;
        for (const edge of weights) {
          if (!edge.to.includes(i) || edge.from.length === 0) continue;
          const source = edge.from.reduce((sum, f) => sum + state[f], 0) / edge.from.length;
          incoming += source * edge.weight;
        }
        const saturation = 1 / (1 + Math.exp(-(state[i] + incoming - 0.5) * 3));
        return Math.max(0, Math.min(1, state[i] + 0.35 * (saturation - state[i]) + 0.02 * (random() - 0.5)));
      });
      state = next;
      series.push(state.map((v) => Math.round(v * 1000) / 1000));
    }
    trajectories.push(series);
  }

  const mean: Record<string, number[]> = {};
  const p10: Record<string, number[]> = {};
  const p90: Record<string, number[]> = {};
  graph.nodes.forEach((node, nodeIndex) => {
    mean[node.id] = [];
    p10[node.id] = [];
    p90[node.id] = [];
    for (let year = 0; year < years; year += 1) {
      const values = trajectories.map((series) => series[year][nodeIndex]).sort((a, b) => a - b);
      mean[node.id].push(Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 1000) / 1000);
      p10[node.id].push(values[Math.floor(values.length * 0.1)]);
      p90[node.id].push(values[Math.floor(values.length * 0.9)]);
    }
  });

  return {
    schema: "tamv.atlas.simulation/v1",
    seed, runs, startYear, endYear,
    nodes: graph.nodes.map((node) => node.id),
    mean, p10, p90,
    note: "Bandas de sensibilidad del modelo sobre el hipergrafo; no son predicciones empíricas ni intervalos de confianza.",
  };
}
