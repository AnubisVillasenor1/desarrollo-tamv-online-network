import { build, simulate, seedState, type HcuScenario, type HcuShock, type HcuState } from "./hcu-core.mjs";
import { lintHcuText } from "./governance-spec.ts";
import { HCU_MODEL_VERSION } from "./model.ts";

export const HCU_LIMITS = {
  maxBodyBytes: 32_768,
  maxShocks: 16,
  maxQuarantine: 64,
  maxMcRuns: 200,
  maxLintChars: 200_000,
} as const;

export const HCU_DISCLAIMER =
  "Modelo exploratorio con pesos, rezagos y parametros de escenario hipoteticos. No es prediccion, no es evidencia empirica y no certifica nada.";

export type SimulateInput = {
  scenario: HcuScenario;
  shocks: HcuShock[];
  quarantine: string[];
  mcRuns: number;
  seed: number;
};

type Fail = { readonly ok: false; readonly status: 400 | 413 | 415; readonly error: string };
type Ok<V> = { readonly ok: true; readonly value: V };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function parseSimulateInput(raw: unknown): Ok<SimulateInput> | Fail {
  if (!isObj(raw)) return { ok: false, status: 400, error: "El cuerpo debe ser un objeto JSON." };
  const S = seedState();
  const ids = new Set(S.atoms.map((a) => a.id));

  const scenario = (raw.scenario ?? "A") as HcuScenario;
  if (!["A", "B", "C"].includes(scenario)) return { ok: false, status: 400, error: "Escenario invalido (A|B|C)." };

  const seed = raw.seed == null ? 42 : raw.seed;
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > 2_147_483_647) {
    return { ok: false, status: 400, error: "seed debe ser entero entre 0 y 2147483647." };
  }
  const mcRuns = raw.mcRuns == null ? 0 : raw.mcRuns;
  if (typeof mcRuns !== "number" || !Number.isInteger(mcRuns) || mcRuns < 0 || mcRuns > HCU_LIMITS.maxMcRuns) {
    return { ok: false, status: 400, error: `mcRuns debe ser entero entre 0 y ${HCU_LIMITS.maxMcRuns}.` };
  }

  const shocksRaw = raw.shocks ?? [];
  if (!Array.isArray(shocksRaw) || shocksRaw.length > HCU_LIMITS.maxShocks) {
    return { ok: false, status: 400, error: `shocks debe ser una lista de maximo ${HCU_LIMITS.maxShocks}.` };
  }
  const shocks: HcuShock[] = [];
  for (const s of shocksRaw) {
    if (!isObj(s) || typeof s.node !== "string" || !ids.has(s.node)) return { ok: false, status: 400, error: "Cada shock debe referir un nodo existente." };
    const year = s.year;
    const mag = s.mag;
    if (typeof year !== "number" || !Number.isInteger(year) || year < 2026 || year > 2040) return { ok: false, status: 400, error: "shock.year fuera de 2026-2040." };
    if (typeof mag !== "number" || !Number.isFinite(mag) || mag < -2 || mag > 2) return { ok: false, status: 400, error: "shock.mag debe estar entre -2 y 2." };
    shocks.push({ id: String(s.id ?? `shock-${shocks.length}`), node: s.node, year, mag });
  }

  const quarantineRaw = raw.quarantine ?? [];
  if (!Array.isArray(quarantineRaw) || quarantineRaw.length > HCU_LIMITS.maxQuarantine) {
    return { ok: false, status: 400, error: `quarantine debe ser una lista de maximo ${HCU_LIMITS.maxQuarantine}.` };
  }
  const quarantine: string[] = [];
  for (const q of quarantineRaw) {
    if (typeof q !== "string" || !ids.has(q)) return { ok: false, status: 400, error: "quarantine solo puede contener IDs de atomos existentes." };
    quarantine.push(q);
  }

  return { ok: true, value: { scenario, shocks, quarantine, mcRuns, seed } };
}

export function runSimulation(input: SimulateInput) {
  const state = seedState();
  const model = build(state);
  const sim = simulate(model, input.shocks, input.quarantine, input.scenario);
  return {
    modelVersion: HCU_MODEL_VERSION,
    mode: "exploratory-no-db",
    disclaimer: HCU_DISCLAIMER,
    scenario: input.scenario,
    seed: input.seed,
    shocks: input.shocks,
    quarantine: input.quarantine,
    years: Array.from({ length: sim.a.length }, (_, i) => 2026 + i),
    adjustedPotential: Array.from(sim.a).map((n) => Number(n.toFixed(4))),
    tx: Array.from(sim.tx).map((n) => Number(n.toFixed(4))),
    nodes: model.nodes.length,
    hyperedges: model.H.length,
  };
}

export function graphSnapshot() {
  const state: HcuState = seedState();
  const model = build(state);
  return {
    modelVersion: HCU_MODEL_VERSION,
    disclaimer: HCU_DISCLAIMER,
    nodes: state.atoms.map((a) => ({ id: a.id, name: a.name, dom: a.dom, impact: a.impact, risk: a.risk, ev: a.ev, tri: a.tri, role: a.role, prov: a.prov })),
    hyperedges: state.hyp.map((h) => ({ id: h.id, label: h.label, S: h.S, T: h.T, w: h.w, lag: h.lag, off: h.off, origin: h.origin, ref: h.ref, lvl: h.lvl })),
    summary: { nodes: model.nodes.length, hyperedges: model.H.length, shocks: state.shocks.length, quarantined: state.quar.length },
  };
}

export function lintRequest(raw: unknown): Ok<ReturnType<typeof lintHcuText>> | Fail {
  if (!isObj(raw) || typeof raw.text !== "string") {
    return { ok: false, status: 400, error: "Se requiere 'text' (string)." };
  }
  if (raw.text.length > HCU_LIMITS.maxLintChars) {
    return { ok: false, status: 413, error: `text excede ${HCU_LIMITS.maxLintChars} caracteres.` };
  }
  return { ok: true, value: lintHcuText(raw.text) };
}
