import { runCognitiveDecision, type CognitiveEngineOptions, type CognitiveDecisionRecord } from "./engine.ts";
import { runNativeMission, type NativeMissionRecord } from "../native-mission.ts";
import { cognitiveDecisionToBookpiEvidence } from "./bookpi-adapter.ts";
import { evaluateTinaPolicy, type TinaPolicyDecision, type TinaRisk, type TinaPolicyInput } from "./tina-policy.ts";
import type { BookpiEvidenceRegistry } from "./bookpi-evidence-registry.ts";

export interface TinaCognitivePlan {
  schema: "tamv.tina.cognitive-plan.v1";
  allowed: boolean;
  reason: string;
  policy: TinaPolicyDecision;
  missionStatus: "planned" | "blocked" | "review_required" | null;
  mission: NativeMissionRecord | null;
  decision: CognitiveDecisionRecord | null;
  bookpiEvidence: ReturnType<typeof cognitiveDecisionToBookpiEvidence> | null;
}

const ACTIONS = new Set<TinaPolicyInput["action"]>([
  "analyze", "read", "write", "publish", "transfer", "delete", "execute",
]);
const RISK_ORDER: Record<TinaRisk, number> = { low: 0, medium: 1, high: 2, critical: 3 };

/**
 * Classify the requested operation before policy evaluation. Client-supplied risk
 * can raise the risk, but cannot lower the minimum risk assigned to a side effect.
 * Unknown explicit actions fail closed as execute.
 */
export function classifyTinaRequest(body: Record<string, unknown>): {
  action: TinaPolicyInput["action"];
  risk: TinaRisk;
} {
  const rawAction = body.requestedAction ?? body.action;
  const action: TinaPolicyInput["action"] = rawAction === undefined
    ? "analyze"
    : (typeof rawAction === "string" && ACTIONS.has(rawAction as TinaPolicyInput["action"])
      ? rawAction as TinaPolicyInput["action"]
      : "execute");

  const minimumRisk: TinaRisk =
    action === "delete" || action === "transfer" || action === "execute" ? "critical"
      : action === "write" || action === "publish" ? "high"
        : "low";
  const requestedRisk = body.risk;
  const risk: TinaRisk = requestedRisk === "low" || requestedRisk === "medium"
    || requestedRisk === "high" || requestedRisk === "critical"
    ? (RISK_ORDER[requestedRisk] > RISK_ORDER[minimumRisk] ? requestedRisk : minimumRisk)
    : minimumRisk === "low" ? "medium" : minimumRisk;
  return { action, risk };
}

function collectEvidenceRefs(body: Record<string, unknown>): string[] {
  const refs: string[] = [];
  for (const key of ["choice", "noul"] as const) {
    const section = body[key];
    if (section && typeof section === "object" && !Array.isArray(section)) {
      const ids = (section as Record<string, unknown>).evidenceIds;
      if (Array.isArray(ids)) refs.push(...ids.filter((id): id is string => typeof id === "string"));
    }
  }
  return refs;
}

export async function tinaRouteCognitive(
  rawInput: unknown,
  options: CognitiveEngineOptions & { now?: () => Date; env?: Readonly<Record<string, string | undefined>>; evidenceRegistry?: BookpiEvidenceRegistry } = {},
): Promise<TinaCognitivePlan> {
  const body = (rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)) ? (rawInput as Record<string, unknown>) : {};
  const requestId = typeof body.requestId === "string" ? body.requestId : "missing-request-id";
  const evidenceRefs = collectEvidenceRefs(body);
  let evidenceRefsVerified = false;
  if (options.evidenceRegistry && evidenceRefs.length > 0) {
    try {
      const evidenceVerification = await options.evidenceRegistry.verifyReferences(evidenceRefs);
      evidenceRefsVerified = evidenceVerification.ok;
    } catch {
      // Store outages must become a policy denial, never an unhandled route error.
      evidenceRefsVerified = false;
    }
  }
  const { action, risk } = classifyTinaRequest(body);

  const mission = await runNativeMission({
    requestId: typeof body.requestId === "string" ? body.requestId : undefined,
    operation: {
      action: {
        skillId: "skill.foundation-model",
        action: "cognitive_decision",
        target: "isabella.cognitive",
        dataClasses: (Array.isArray(body.images) && body.images.length > 0) ? ["internal"] : ["public"],
        reversible: true,
        humanApproved: false,
        territorialImpact: "low",
        riskLevel: risk,
        consentGranted: false,
      },
      intent: typeof body.intent === "string" ? body.intent : "cognitive_decision",
      description: "TINA routed cognitive decision",
      impact: 2,
      benefit: 3,
      cost: 1,
      probability: 0.2,
    },
    preflightText: typeof body.text === "string" ? body.text : (typeof body.intent === "string" ? body.intent : ""),
    includeLatido: false,
  }, { now: options.now, env: options.env });

  const policyInput = {
    requestId,
    missionStatus: (mission.ok ? mission.record.status : "blocked") as "planned" | "blocked" | "review_required",
    risk,
    action,
    decisionErrors: mission.ok ? [] : ["MISSION_INVALID"],
    evidenceRequired: body.requireEvidence === true,
    evidenceRefs,
    // Fail closed unless an injected durable BookPI store verifies every reference.
    evidenceRefsVerified,
    humanApproved: false,
    modelOutputRequestedAsAuthorization: body.authorize === true || body.executeAction === true,
  };

  if (!mission.ok) {
    const policy = evaluateTinaPolicy(policyInput);
    return { schema: "tamv.tina.cognitive-plan.v1", allowed: false, reason: "MISSION_INVALID", policy, missionStatus: null, mission: null, decision: null, bookpiEvidence: null };
  }
  if (mission.record.status === "blocked") {
    const policy = evaluateTinaPolicy(policyInput);
    return { schema: "tamv.tina.cognitive-plan.v1", allowed: false, reason: "MISSION_BLOCKED", policy, missionStatus: mission.record.status, mission: mission.record, decision: null, bookpiEvidence: null };
  }

  const decision = await runCognitiveDecision(rawInput, options);
  if (!decision.ok) {
    const policy = evaluateTinaPolicy({ ...policyInput, decisionErrors: [decision.code] });
    return { schema: "tamv.tina.cognitive-plan.v1", allowed: false, reason: decision.code, policy, missionStatus: mission.record.status, mission: mission.record, decision: null, bookpiEvidence: null };
  }

  const policy = evaluateTinaPolicy({
    ...policyInput,
    missionStatus: mission.record.status,
    decisionErrors: decision.record.errors,
  });
  const bookpiEvidence = cognitiveDecisionToBookpiEvidence(decision.record);
  return {
    schema: "tamv.tina.cognitive-plan.v1",
    allowed: policy.outcome === "allow_analysis",
    reason: policy.reasons[0] ?? (policy.outcome === "allow_analysis" ? "DECISION_READY_NON_AUTHORIZING" : "POLICY_REVIEW_REQUIRED"),
    policy,
    missionStatus: mission.record.status,
    mission: mission.record,
    decision: decision.record,
    bookpiEvidence,
  };
}
