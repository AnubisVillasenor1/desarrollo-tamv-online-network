/**
 * LUMEN — gobernanza constitucional.
 *
 * Evalúa una acción antes de que cualquier skill la ejecute. Es fail-closed:
 * una entrada malformada, un skill desconocido o una acción irreversible sin
 * aprobación humana terminan en bloqueo o restricción, nunca en permiso.
 */
import { canonicalJson, sha256Hex } from "./mnemos.ts";
import type {
  ActionRequest,
  DataClass,
  GovernanceDecision,
  GovernanceLogEntry,
  LumenOutput,
  PolicyContext,
  RiskLevel,
} from "./types.ts";

const SKILLS = new Set([
  "skill.orion",
  "skill.sophia",
  "skill.argus",
  "skill.mnemos",
  "skill.lumen",
  "skill.foundation-model",
  "skill.nanolize",
  "kernel.resonance",
  "kernel.crono_anamnesis",
  "kernel.empatia_antifragil",
  "kernel.transduccion_estetica",
  "kernel.omnipresencia_mesh",
  "governance.readiness-scorecard",
  "governance.evidence-gate",
  "security.secret-boundary",
  "communication.presentation-outline",
]);

const DATA_CLASSES = new Set<DataClass>([
  "public",
  "internal",
  "personal",
  "sensitive",
  "territorial",
  "health",
]);

const RISKS = new Set<RiskLevel>(["low", "medium", "high", "critical"]);

export const DEFAULT_POLICY: Required<PolicyContext> = {
  allowedSkills: [...SKILLS].sort(),
  forbiddenTargets: [],
  requireConsentFor: ["personal", "sensitive", "health", "territorial"],
  blockIrreversibleWithoutHuman: true,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateAction(value: unknown): { ok: true; action: ActionRequest } | { ok: false; problems: string[] } {
  if (!isRecord(value)) return { ok: false, problems: ["La acción debe ser un objeto."] };
  const problems: string[] = [];
  const skillId = typeof value.skillId === "string" ? value.skillId.trim() : "";
  const action = typeof value.action === "string" ? value.action.trim() : "";
  const target = typeof value.target === "string" ? value.target.trim() : "";
  if (!skillId) problems.push("Falta skillId.");
  if (!action) problems.push("Falta action.");
  if (!target) problems.push("Falta target.");
  if (!Array.isArray(value.dataClasses) || !value.dataClasses.every((item) => typeof item === "string" && DATA_CLASSES.has(item as DataClass))) {
    problems.push("dataClasses contiene clases no reconocidas.");
  }
  if (typeof value.reversible !== "boolean") problems.push("reversible debe ser booleano.");
  if (typeof value.humanApproved !== "boolean") problems.push("humanApproved debe ser booleano.");
  if (value.territorialImpact !== "low" && value.territorialImpact !== "medium" && value.territorialImpact !== "high") {
    problems.push("territorialImpact no es válido.");
  }
  if (typeof value.riskLevel !== "string" || !RISKS.has(value.riskLevel as RiskLevel)) {
    problems.push("riskLevel no es válido.");
  }
  if (problems.length > 0) return { ok: false, problems };
  return {
    ok: true,
    action: {
      skillId,
      action,
      target,
      dataClasses: value.dataClasses as DataClass[],
      reversible: value.reversible as boolean,
      humanApproved: value.humanApproved as boolean,
      territorialImpact: value.territorialImpact as ActionRequest["territorialImpact"],
      riskLevel: value.riskLevel as RiskLevel,
      consentGranted: value.consentGranted === true,
    },
  };
}

function decide(
  action: ActionRequest,
  policy: Required<PolicyContext>,
): { decision: GovernanceDecision; rationale: string; policies: string[] } {
  const policies: string[] = [];

  if (!policy.allowedSkills.includes(action.skillId)) {
    return {
      decision: "block",
      rationale: `El skill ${action.skillId} no está en la lista constitucional; se bloquea por defecto.`,
      policies: ["allowlist"],
    };
  }
  policies.push("allowlist");

  const forbidden = policy.forbiddenTargets.find((target) =>
    action.target.toLowerCase().includes(target.toLowerCase()),
  );
  if (forbidden) {
    return {
      decision: "block",
      rationale: `El objetivo contiene un término prohibido (${forbidden}).`,
      policies: ["forbidden_targets"],
    };
  }

  const consentRequired = action.dataClasses.some((dataClass) => policy.requireConsentFor.includes(dataClass));
  if (consentRequired && !action.consentGranted) {
    return {
      decision: "block",
      rationale: "La acción usa datos que requieren consentimiento y no consta otorgado.",
      policies: ["consent_required"],
    };
  }
  if (consentRequired) policies.push("consent_required");

  if (action.riskLevel === "critical") {
    return action.humanApproved
      ? {
          decision: "restrict",
          rationale: "Riesgo crítico con aprobación humana: se permite sólo con alcance restringido y registro.",
          policies: [...policies, "critical_risk", "human_in_the_loop"],
        }
      : {
          decision: "escalate_human",
          rationale: "Riesgo crítico sin aprobación humana: se escala antes de ejecutar.",
          policies: [...policies, "critical_risk", "human_in_the_loop"],
        };
  }

  if (!action.reversible && policy.blockIrreversibleWithoutHuman && !action.humanApproved) {
    return {
      decision: "restrict",
      rationale: "La acción es irreversible y no tiene aprobación humana; queda restringida.",
      policies: [...policies, "irreversible_requires_human"],
    };
  }

  if (action.territorialImpact === "high" && !action.humanApproved) {
    return {
      decision: "escalate_human",
      rationale: "Impacto territorial alto sin aprobación humana: se requiere revisión del Consejo.",
      policies: [...policies, "territorial_review"],
    };
  }

  if (action.riskLevel === "high" && !action.humanApproved) {
    return {
      decision: "restrict",
      rationale: "Riesgo alto sin aprobación humana: se restringe el alcance.",
      policies: [...policies, "high_risk_requires_human"],
    };
  }

  return {
    decision: "permit",
    rationale: "La acción cumple la allowlist, el consentimiento aplicable y los límites de riesgo.",
    policies: [...policies, "permitted"],
  };
}

export function evaluateAction(
  input: unknown,
  context: PolicyContext = {},
  now = new Date(),
): LumenOutput {
  const policy: Required<PolicyContext> = {
    allowedSkills: context.allowedSkills ?? DEFAULT_POLICY.allowedSkills,
    forbiddenTargets: context.forbiddenTargets ?? DEFAULT_POLICY.forbiddenTargets,
    requireConsentFor: context.requireConsentFor ?? DEFAULT_POLICY.requireConsentFor,
    blockIrreversibleWithoutHuman:
      context.blockIrreversibleWithoutHuman ?? DEFAULT_POLICY.blockIrreversibleWithoutHuman,
  };
  const validated = validateAction(input);

  if (!validated.ok) {
    const rationale = `Entrada inválida: ${validated.problems.join(" ")}`;
    return {
      decision: "block",
      rationale,
      requiresHumanReview: true,
      logEntry: buildLog("block", ["fail_closed", "invalid_input"], rationale, input, now),
    };
  }

  const result = decide(validated.action, policy);
  return {
    decision: result.decision,
    rationale: result.rationale,
    requiresHumanReview: result.decision !== "permit",
    logEntry: buildLog(result.decision, result.policies, result.rationale, validated.action, now),
  };
}

function buildLog(
  decision: GovernanceDecision,
  policies: string[],
  rationale: string,
  payload: unknown,
  now: Date,
): GovernanceLogEntry {
  const actionHash = sha256Hex(canonicalJson(payload));
  return {
    id: `lumen:${actionHash.slice(0, 16)}`,
    at: now.toISOString(),
    actionHash,
    decision,
    policiesApplied: policies,
    rationale,
  };
}

export function routeIntent(intent: string): { skillId: string; humanReview: boolean } {
  switch (intent) {
    case "tourism":
      return { skillId: "kernel.transduccion_estetica", humanReview: false };
    case "governance":
      return { skillId: "skill.lumen", humanReview: true };
    case "research":
      return { skillId: "skill.sophia", humanReview: false };
    case "business":
      return { skillId: "skill.argus", humanReview: true };
    case "citizen":
      return { skillId: "skill.mnemos", humanReview: false };
    default:
      return { skillId: "skill.lumen", humanReview: true };
  }
}
