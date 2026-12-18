import {
  canonicalDigest, isRecord, requireIntRange, requireRecord, requireString,
} from "../governance/canonical-json.ts";
import type { CrownFactorInput, CrownFactorName } from "../governance/crown.ts";

/**
 * Validador de plan pre-emisión (scratchpad) de Isabella.
 * Revisa el plan en aislamiento antes de EXECUTION/PRODUCTION y sugiere
 * factores para CROWN. Nunca auto-concede identidad ni autoridad: esos
 * factores salen siempre ausentes y debe acreditarlos el llamador con
 * evidencia externa. Un plan válido no es una autorización.
 */
export type ScratchpadDomain = "DIGITAL" | "INTEGRATED" | "DISTRIBUTED";
export type StepKind = "read" | "compute" | "mutate" | "code" | "external" | "emit";

export interface ScratchpadStep {
  id: string;
  kind: StepKind;
  target: string;
  rationale: string;
  evidence_ref?: string;
  token_estimate: number;
  depends_on?: string[];
}

export interface ScratchpadInput {
  plan_id: string;
  domain: ScratchpadDomain;
  federation: string; // F1..F7
  intent: string;
  steps: ScratchpadStep[];
  budget: { max_steps: number; max_tokens: number };
  economic_asset_touch: boolean;
  proposed_output_ref: string;
}

export interface ScratchpadResult {
  valid: boolean;
  problems: string[];
  metrics: {
    step_count: number;
    token_estimate_total: number;
    mutating_steps: number;
    evidence_coverage: number;
  };
  /** Factores sugeridos: identity/authority siempre ausentes. */
  suggested_factors: Record<CrownFactorName, CrownFactorInput>;
  plan_digest: string;
}

const MUTATING: ReadonlySet<string> = new Set(["mutate", "code", "external", "emit"]);

export function validateScratchpad(raw: unknown): ScratchpadResult {
  const input = requireRecord("scratchpad", raw) as unknown as ScratchpadInput;
  requireString("plan_id", input.plan_id, 128);
  requireString("intent", input.intent, 1024);
  requireString("proposed_output_ref", input.proposed_output_ref, 512);
  if (!["DIGITAL", "INTEGRATED", "DISTRIBUTED"].includes(input.domain)) {
    throw new Error("domain: DIGITAL|INTEGRATED|DISTRIBUTED");
  }
  if (typeof input.federation !== "string" || !/^F[1-7]$/u.test(input.federation)) {
    throw new Error("federation: F1..F7");
  }
  const budget = requireRecord("budget", input.budget);
  const maxSteps = requireIntRange("budget.max_steps", budget.max_steps, 1, 10000);
  const maxTokens = requireIntRange("budget.max_tokens", budget.max_tokens, 1, 100000000);
  if (typeof input.economic_asset_touch !== "boolean") {
    throw new Error("economic_asset_touch: booleano obligatorio");
  }
  if (!Array.isArray(input.steps) || input.steps.length === 0) {
    throw new Error("steps: lista no vacía obligatoria");
  }

  const problems: string[] = [];
  const ids = new Set<string>();
  let tokenTotal = 0;
  let mutating = 0;
  let withEvidence = 0;

  for (const step of input.steps as unknown[]) {
    if (!isRecord(step)) { problems.push("paso no objeto"); continue; }
    const id = typeof step.id === "string" ? step.id : "";
    if (id.trim().length === 0) problems.push("paso sin id");
    if (ids.has(id)) problems.push(`paso duplicado: ${id}`);
    ids.add(id);
    if (!["read", "compute", "mutate", "code", "external", "emit"].includes(step.kind as string)) {
      problems.push(`paso ${id}: kind inválido`);
    }
    if (typeof step.target !== "string" || step.target.trim().length === 0) {
      problems.push(`paso ${id}: target obligatorio`);
    }
    if (typeof step.rationale !== "string" || step.rationale.trim().length < 8) {
      problems.push(`paso ${id}: rationale sustantivo obligatorio`);
    }
    const tokens = step.token_estimate;
    if (typeof tokens !== "number" || !Number.isFinite(tokens) || tokens < 0) {
      problems.push(`paso ${id}: token_estimate inválido`);
    } else tokenTotal += tokens;
    const hasEvidence = typeof step.evidence_ref === "string" && step.evidence_ref.trim().length > 0;
    if (hasEvidence) withEvidence += 1;
    if (MUTATING.has(step.kind as string)) {
      mutating += 1;
      if (!hasEvidence) problems.push(`paso ${id} (${step.kind as string}): evidence_ref obligatorio`);
    }
    if (step.depends_on !== undefined) {
      if (!Array.isArray(step.depends_on)) problems.push(`paso ${id}: depends_on debe ser lista`);
      else {
        for (const dep of step.depends_on as unknown[]) {
          if (typeof dep !== "string" || !ids.has(dep)) {
            problems.push(`paso ${id}: dependencia no previa o inexistente: ${String(dep)}`);
          }
        }
      }
    }
  }

  if (input.steps.length > maxSteps) problems.push("presupuesto de pasos excedido");
  if (tokenTotal > maxTokens) problems.push("presupuesto de tokens excedido");
  if (input.economic_asset_touch) {
    problems.push("el plan toca activos económicos: POLICY en 0 (inmunidad económica)");
  }
  if (input.domain !== "DIGITAL" && mutating > 0
    && !(input.steps as ScratchpadStep[]).some((s) => s.kind === "read")) {
    problems.push("dominio físico/distribuido con mutación sin paso de lectura/percepción previo");
  }

  const valid = problems.length === 0;
  const digest = canonicalDigest("TAMV-SCRATCHPAD-V1", input);
  const absent: CrownFactorInput = { present: false };
  return {
    valid,
    problems,
    metrics: {
      step_count: input.steps.length,
      token_estimate_total: tokenTotal,
      mutating_steps: mutating,
      evidence_coverage: input.steps.length === 0 ? 0 : withEvidence / input.steps.length,
    },
    suggested_factors: {
      identity: absent,
      authority: absent,
      policy: valid && !input.economic_asset_touch
        ? { present: true, evidence_ref: digest } : absent,
      evidence: valid && mutating > 0
        ? { present: true, evidence_ref: digest } : absent,
      safety: valid ? { present: true, evidence_ref: digest } : absent,
      validity: absent, // la vigencia la declara el llamador con expires_at
    },
    plan_digest: digest,
  };
}
