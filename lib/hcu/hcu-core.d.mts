/* Tipos minimos del nucleo HCU exploratorio (compute-only). */
export interface HcuNode {
  id: string;
  name: string;
  dom: number;
  impact: number;
  risk: number;
  ev: number;
  note?: string;
  prov?: boolean;
  custom?: boolean;
  tri?: string;
  role?: string;
  deg?: number;
  cross?: boolean;
  [k: string]: unknown;
}
export interface HcuAtom {
  id: string;
  name: string;
  dom: number;
  impact: number;
  risk: number;
  ev: number;
  note: string;
  prov: boolean;
  custom: boolean;
  tri: string;
  role: string;
}
export interface HcuHyperedge {
  id: string;
  label: string;
  S: string[];
  T: [string, 1 | -1][];
  w: number;
  lag: number;
  off: boolean;
  origin: string;
  ref: string;
  lvl: string;
}
export interface HcuShock {
  id: string;
  node: string;
  year: number;
  mag: number;
}
export interface HcuState {
  v: number;
  atoms: HcuAtom[];
  hyp: HcuHyperedge[];
  shocks: HcuShock[];
  quar: string[];
  domains: Array<{ id: string; name: string }>;
  [k: string]: unknown;
}
export interface HcuModel {
  nodes: HcuNode[];
  idx: Record<string, number>;
  H: HcuHyperedge[];
  deg: number[];
  cross: boolean[];
  domAtoms: HcuNode[][];
  invalid: unknown[];
}
export interface HcuSim {
  a: Float64Array;
  tx: Float64Array;
}
export type HcuScenario = "A" | "B" | "C";
export const Y0: number;
export const T: number;
export const SC: Record<HcuScenario, { name: string; gain: number; decay: number; amp: number }>;
export function seedState(): HcuState;
export function build(s: HcuState): HcuModel;
export function simulate(
  m: HcuModel,
  shocks: HcuShock[],
  quar: string[],
  scen: HcuScenario,
  pert?: unknown,
): HcuSim;
