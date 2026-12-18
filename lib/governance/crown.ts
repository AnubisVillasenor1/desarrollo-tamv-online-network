import { canonicalDigest, requireRecord, requireString } from "./canonical-json.ts";

/**
 * CROWN — árbitro fail-closed de 6 factores (regla strictly-wins, Edwin 2026-12-08):
 *   ALLOW = IDENTITY ∧ AUTHORITY ∧ POLICY ∧ EVIDENCE ∧ SAFETY ∧ VALIDITY
 * VALIDITY = vigencia verificable: la decisión declara expires_at futuro
 * contra un reloj inyectado. Un factor presente sin evidence_ref cuenta como
 * ausente: ningún booleano auto-concedido es prueba.
 * Precedencia: REJECT > ESCALATE > REPAIR > DEGRADE > ALLOW.
 */
export const CROWN_VERSION = "TAMV-CROWN-V2-6F" as const;
export const CROWN_FACTORS = [
  "identity", "authority", "policy", "evidence", "safety", "validity",
] as const;
export type CrownFactorName = (typeof CROWN_FACTORS)[number];
export type CrownVerdictKind = "ALLOW" | "REPAIR" | "DEGRADE" | "REJECT" | "ESCALATE";

export interface CrownFactorInput {
  present: boolean;
  evidence_ref?: string;
  detail?: string;
}

export interface CrownInput {
  operation_id: string;
  operation_type: string;
  decision_class: "D0" | "D1" | "D2" | "D3";
  factors: Record<CrownFactorName, CrownFactorInput>;
  /** Vigencia declarada (ISO). Obligatoria para que VALIDITY pueda pasar. */
  expires_at?: string;
  /** Reloj inyectado (ISO). Obligatorio: el digest no usa Date.now(). */
  evaluated_at: string;
  repairable_defects?: string[];
  degraded_scope?: string;
  requires_human_approval?: boolean;
}

export interface CrownVerdict {
  crown_version: typeof CROWN_VERSION;
  operation_id: string;
  operation_type: string;
  decision_class: CrownInput["decision_class"];
  verdict: CrownVerdictKind;
  reason: string;
  allow_product: 0 | 1;
  missing_factors: CrownFactorName[];
  factors: Record<CrownFactorName, { present: boolean; evidence_ref: string | null }>;
  expires_at: string | null;
  evaluated_at: string;
  verdict_digest: string;
}

function parseIso(name: string, value: unknown): number {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${name}: marca ISO obligatoria`);
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`${name}: marca ISO inválida`);
  return ms;
}

export function evaluateCrown(raw: unknown): CrownVerdict {
  const input = requireRecord("crown", raw) as unknown as CrownInput;
  const operationId = requireString("operation_id", input.operation_id, 128);
  const operationType = requireString("operation_type", input.operation_type, 128);
  if (!["D0", "D1", "D2", "D3"].includes(input.decision_class)) {
    throw new Error("decision_class: debe ser D0|D1|D2|D3");
  }
  const evaluatedMs = parseIso("evaluated_at", input.evaluated_at);
  const expiresMs = input.expires_at === undefined ? null : parseIso("expires_at", input.expires_at);
  const factorsIn = requireRecord("factors", input.factors);

  const factors = {} as CrownVerdict["factors"];
  const missing: CrownFactorName[] = [];
  for (const name of CROWN_FACTORS) {
    const factor = factorsIn[name] as CrownFactorInput | undefined;
    let ok = factor?.present === true
      && typeof factor.evidence_ref === "string"
      && factor.evidence_ref.trim().length > 0;
    if (name === "validity") {
      // Vigencia verificable: expires_at futuro contra el reloj inyectado.
      ok = ok && expiresMs !== null && expiresMs > evaluatedMs;
    }
    factors[name] = {
      present: ok,
      evidence_ref: ok ? (factor?.evidence_ref as string) : null,
    };
    if (!ok) missing.push(name);
  }

  const defects = Array.isArray(input.repairable_defects)
    ? input.repairable_defects.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
    : [];
  const degradedScope = typeof input.degraded_scope === "string" && input.degraded_scope.trim().length > 0
    ? input.degraded_scope.trim() : null;

  let verdict: CrownVerdictKind;
  let reason: string;
  if (missing.length > 0) {
    verdict = "REJECT";
    reason = `DEFAULT=DENY: factor ausente o sin evidencia: ${missing.join(", ")}.`;
  } else if (input.requires_human_approval === true
    || input.decision_class === "D2" || input.decision_class === "D3") {
    verdict = "ESCALATE";
    reason = input.requires_human_approval === true
      ? "Se requiere aprobación humana."
      : `Clase de decisión ${input.decision_class}: escala a revisión humana.`;
  } else if (defects.length > 0) {
    verdict = "REPAIR";
    reason = `Defecto reparable: ${defects.join("; ")}.`;
  } else if (degradedScope !== null) {
    verdict = "DEGRADE";
    reason = `Autorizado con alcance reducido: ${degradedScope}.`;
  } else {
    verdict = "ALLOW";
    reason = "Los seis factores I∧A∧P∧E∧S∧V están presentes con evidencia y vigencia.";
  }

  const body = {
    crown_version: CROWN_VERSION,
    operation_id: operationId,
    operation_type: operationType,
    decision_class: input.decision_class,
    verdict,
    reason,
    allow_product: (verdict === "ALLOW" ? 1 : 0) as 0 | 1,
    missing_factors: missing,
    factors,
    expires_at: input.expires_at ?? null,
    evaluated_at: input.evaluated_at,
  };
  return { ...body, verdict_digest: canonicalDigest("TAMV-CROWN-VERDICT-V2", body) };
}
