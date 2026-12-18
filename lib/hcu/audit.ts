import {
  canonicalDigest, isRecord, requireRecord,
} from "../governance/canonical-json.ts";

/**
 * Auditoría HCU A1–A7 pura y genérica sobre un hipergrafo declarado.
 * Tipos propios documentados; no asume la forma exacta de la semilla remota:
 * el llamador adapta su semilla a {atoms, hyperedges, scenarios?}.
 *
 * A1 integridad referencial · A2 rangos · A3 unicidad · A4 procedencia
 * A5 sello canónico · A6 reproducibilidad · A7 huérfanos
 */
export interface HcuAtom {
  id: string;
  label: string;
  evidence: number; // Z en [0,1]
  impact: number; // X en [0,1]
  risk: number; // Y en [0,1]
  provenance_ref?: string;
}

export interface HcuHyperedge {
  id: string;
  sources: string[];
  targets: string[];
  sign: 1 | -1;
  weight: number; // [-1,1]
  provenance_ref?: string;
}

export interface HcuScenario {
  id: string;
  /** Serie declarada o producida por simulate; debe ser reproducible. */
  series: number[];
}

export interface HcuGraphInput {
  atoms: HcuAtom[];
  hyperedges: HcuHyperedge[];
  scenarios?: HcuScenario[];
}

export interface HcuAuditCheck { id: string; ok: boolean; problems: string[] }

export interface HcuAuditResult {
  ok: boolean;
  checks: HcuAuditCheck[];
  orphans: string[];
  seal: string;
  counts: { atoms: number; hyperedges: number; scenarios: number };
}

function inRange(value: unknown, min: number, max: number): boolean {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

export function auditHcuGraph(
  raw: unknown,
  simulate?: (scenario: HcuScenario) => number[],
): HcuAuditResult {
  const input = requireRecord("hcu", raw) as unknown as HcuGraphInput;
  if (!Array.isArray(input.atoms) || input.atoms.length === 0) {
    throw new Error("atoms: lista no vacía obligatoria");
  }
  if (!Array.isArray(input.hyperedges)) throw new Error("hyperedges: lista obligatoria");
  const scenarios = input.scenarios ?? [];
  if (!Array.isArray(scenarios)) throw new Error("scenarios: lista obligatoria");

  const a1: string[] = [];
  const a2: string[] = [];
  const a3: string[] = [];
  const a4: string[] = [];
  const a6: string[] = [];

  const atomIds = new Set<string>();
  for (const atom of input.atoms as unknown[]) {
    if (!isRecord(atom) || typeof atom.id !== "string" || atom.id.trim().length === 0) {
      a3.push("átomo sin id");
      continue;
    }
    if (atomIds.has(atom.id)) a3.push(`átomo duplicado: ${atom.id}`);
    atomIds.add(atom.id);
    if (typeof atom.label !== "string" || atom.label.trim().length === 0) {
      a2.push(`átomo ${atom.id}: label obligatorio`);
    }
    for (const field of ["evidence", "impact", "risk"] as const) {
      if (!inRange(atom[field], 0, 1)) a2.push(`átomo ${atom.id}: ${field} fuera de [0,1]`);
    }
    if (typeof atom.provenance_ref !== "string" || atom.provenance_ref.trim().length === 0) {
      a4.push(`átomo ${atom.id}: sin provenance_ref`);
    }
  }

  const edgeIds = new Set<string>();
  const referenced = new Set<string>();
  for (const edge of input.hyperedges as unknown[]) {
    if (!isRecord(edge) || typeof edge.id !== "string" || edge.id.trim().length === 0) {
      a3.push("hiperarista sin id");
      continue;
    }
    if (edgeIds.has(edge.id)) a3.push(`hiperarista duplicada: ${edge.id}`);
    edgeIds.add(edge.id);
    for (const side of ["sources", "targets"] as const) {
      const list = edge[side];
      if (!Array.isArray(list) || list.length === 0) {
        a1.push(`hiperarista ${edge.id}: ${side} vacío`);
        continue;
      }
      for (const ref of list as unknown[]) {
        if (typeof ref !== "string" || !atomIds.has(ref)) {
          a1.push(`hiperarista ${edge.id}: referencia inexistente en ${side}: ${String(ref)}`);
        } else referenced.add(ref);
      }
    }
    if (edge.sign !== 1 && edge.sign !== -1) a2.push(`hiperarista ${edge.id}: sign debe ser 1|-1`);
    if (!inRange(edge.weight, -1, 1)) a2.push(`hiperarista ${edge.id}: weight fuera de [-1,1]`);
    if (typeof edge.provenance_ref !== "string" || edge.provenance_ref.trim().length === 0) {
      a4.push(`hiperarista ${edge.id}: sin provenance_ref`);
    }
  }

  const scenarioIds = new Set<string>();
  for (const scenario of scenarios as unknown[]) {
    if (!isRecord(scenario) || typeof scenario.id !== "string") {
      a6.push("escenario sin id");
      continue;
    }
    if (scenarioIds.has(scenario.id)) a3.push(`escenario duplicado: ${scenario.id}`);
    scenarioIds.add(scenario.id);
    if (!Array.isArray(scenario.series)
      || scenario.series.some((v) => typeof v !== "number" || !Number.isFinite(v))) {
      a6.push(`escenario ${scenario.id}: serie no finita`);
      continue;
    }
    if (simulate) {
      const rerun = simulate(scenario as unknown as HcuScenario);
      const declared = scenario.series as number[];
      if (rerun.length !== declared.length
        || rerun.some((v, i) => !Number.isFinite(v) || Math.abs(v - (declared[i] as number)) > 1e-9)) {
        a6.push(`escenario ${scenario.id}: no reproducible con simulate inyectado`);
      }
    }
  }

  const orphans = [...atomIds].filter((id) => !referenced.has(id)).sort();
  const seal = canonicalDigest("TAMV-HCU-SEAL-V1", {
    atoms: input.atoms, hyperedges: input.hyperedges, scenarios,
  });

  const checks: HcuAuditCheck[] = [
    { id: "A1-referential-integrity", ok: a1.length === 0, problems: a1 },
    { id: "A2-ranges", ok: a2.length === 0, problems: a2 },
    { id: "A3-uniqueness", ok: a3.length === 0, problems: a3 },
    { id: "A4-provenance", ok: a4.length === 0, problems: a4 },
    { id: "A5-canonical-seal", ok: true, problems: [] },
    { id: "A6-reproducibility", ok: a6.length === 0, problems: a6 },
    {
      id: "A7-orphans",
      ok: orphans.length === 0,
      problems: orphans.map((id) => `átomo huérfano: ${id}`),
    },
  ];
  return {
    ok: checks.every((c) => c.ok),
    checks,
    orphans,
    seal,
    counts: { atoms: input.atoms.length, hyperedges: input.hyperedges.length, scenarios: scenarios.length },
  };
}
