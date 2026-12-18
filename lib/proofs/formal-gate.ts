import {
  canonicalDigest, requireIntRange, requireRange, requireRecord, requireString,
} from "../governance/canonical-json.ts";

/**
 * Puerta de evidencia formal estilo Lean 4 (mecanismo de Buehler 2026).
 * Clasifica asserted < simulated < formally_checked. NO ejecuta Lean: exige
 * el recibo del checker (exit 0, sorry=0, axiomas estándar, teorema y
 * referencia archivo:línea, toolchain). Sin recibo completo, degrada.
 */
export type FormalLevel = "asserted" | "simulated" | "formally_checked";

export interface FormalGateInput {
  claim: string;
  claimed_level: FormalLevel;
  theorem_name?: string;
  source_ref?: string; // archivo:línea
  toolchain?: string;
  checker_exit_code?: number;
  sorry_count?: number;
  axioms?: string[];
  simulation_ref?: string;
}

export const STANDARD_AXIOMS = ["propext", "Classical.choice", "Quot.sound"] as const;

export interface FormalGateResult {
  level: FormalLevel;
  accepted: boolean;
  reasons: string[];
  receipt_hash: string;
}

export function evaluateFormalGate(raw: unknown): FormalGateResult {
  const input = requireRecord("formal-gate", raw) as unknown as FormalGateInput;
  requireString("claim", input.claim, 1024);
  if (!["asserted", "simulated", "formally_checked"].includes(input.claimed_level)) {
    throw new Error("claimed_level: asserted|simulated|formally_checked");
  }
  const reasons: string[] = [];
  let level: FormalLevel = "asserted";

  const hasSimulation = typeof input.simulation_ref === "string"
    && input.simulation_ref.trim().length > 0;
  if (hasSimulation) level = "simulated";

  if (input.claimed_level === "formally_checked") {
    const problems: string[] = [];
    if (typeof input.theorem_name !== "string" || input.theorem_name.trim().length === 0) {
      problems.push("theorem_name obligatorio");
    }
    if (typeof input.source_ref !== "string" || !/^[^:\s]+:\d+$/u.test(input.source_ref)) {
      problems.push("source_ref debe ser archivo:línea");
    }
    if (typeof input.toolchain !== "string" || input.toolchain.trim().length === 0) {
      problems.push("toolchain obligatorio");
    }
    if (input.checker_exit_code !== 0) problems.push("checker_exit_code debe ser 0");
    if (input.sorry_count !== 0) problems.push("sorry_count debe ser 0");
    if (!Array.isArray(input.axioms)) {
      problems.push("axioms obligatorio (lista, puede ser vacía)");
    } else {
      const extra = input.axioms.filter(
        (a) => !(STANDARD_AXIOMS as readonly string[]).includes(a),
      );
      if (extra.length > 0) problems.push(`axiomas no estándar: ${extra.join(", ")}`);
    }
    if (problems.length === 0) {
      level = "formally_checked";
      reasons.push("recibo Lean completo: checker 0, sorry 0, axiomas estándar");
    } else {
      reasons.push(`no alcanza formally_checked: ${problems.join("; ")}`);
    }
  } else if (input.claimed_level === "simulated" && !hasSimulation) {
    reasons.push("simulated sin simulation_ref: degrada a asserted");
  }

  const order: Record<FormalLevel, number> = { asserted: 0, simulated: 1, formally_checked: 2 };
  const accepted = order[level] >= order[input.claimed_level];
  if (accepted && reasons.length === 0) reasons.push(`nivel ${level} acreditado por el recibo`);
  return {
    level,
    accepted,
    reasons,
    receipt_hash: canonicalDigest("TAMV-FORMAL-GATE-V1", { input, level }),
  };
}

/**
 * Evaluador didáctico del régimen bilineal de fractura: si los enlaces de la
 * punta son más rígidos (k0) que el material pre-estirado detrás (k1<k0), la
 * velocidad de la grieta puede superar la del sonido del material estirado y
 * queda limitada por la de los enlaces rígidos. Modelo de cadena 1D con
 * c = sqrt(k/m); no es una capacidad ni una medición de TAMV.
 */
export interface FractureRegimeInput { k0: number; k1: number; mass: number }

export function evaluateFractureRegime(raw: unknown) {
  const input = requireRecord("fracture-regime", raw) as unknown as FractureRegimeInput;
  const k0 = requireRange("k0", input.k0, 1e-12, 1e12);
  const k1 = requireRange("k1", input.k1, 1e-12, 1e12);
  const mass = requireRange("mass", input.mass, 1e-12, 1e12);
  const cTip = Math.sqrt(k0 / mass);
  const cStretched = Math.sqrt(k1 / mass);
  const supersonicRegime = k1 < k0;
  return {
    model: "cadena 1D bilineal didáctica (Buehler 2026); no es capacidad TAMV",
    k0, k1, mass,
    sound_speed_tip: cTip,
    sound_speed_stretched: cStretched,
    ratio: cTip / cStretched,
    supersonic_regime: supersonicRegime,
    verdict: supersonicRegime
      ? "régimen supersónico posible: la punta puede superar c del material estirado, limitada por c de la punta"
      : "sin régimen supersónico en este modelo: k1>=k0",
  };
}

export function requireSorryFree(count: unknown): number {
  return requireIntRange("sorry_count", count, 0, 0);
}
