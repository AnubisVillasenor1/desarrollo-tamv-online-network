import { runCognitiveDecision, type CognitiveEngineOptions, type CognitiveDecisionRecord } from "./engine.ts";
import { runNativeMission, type NativeMissionRecord } from "../native-mission.ts";
import { cognitiveDecisionToBookpiEvidence } from "./bookpi-adapter.ts";

export interface TinaCognitivePlan {
  schema: "tamv.tina.cognitive-plan.v1";
  allowed: boolean;
  reason: string;
  missionStatus: "planned" | "blocked" | "review_required" | null;
  mission: NativeMissionRecord | null;
  decision: CognitiveDecisionRecord | null;
  bookpiEvidence: ReturnType<typeof cognitiveDecisionToBookpiEvidence> | null;
}

export async function tinaRouteCognitive(
  rawInput: unknown,
  options: CognitiveEngineOptions & { now?: () => Date; env?: Readonly<Record<string, string | undefined>> } = {},
): Promise<TinaCognitivePlan> {
  // TINA first: governance/reason-of-state gate (fail-closed for invalid ops).
  const body = (rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)) ? (rawInput as Record<string, unknown>) : {};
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
        riskLevel: "medium",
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

  if (!mission.ok) {
    return { schema: "tamv.tina.cognitive-plan.v1", allowed: false, reason: "MISSION_INVALID", missionStatus: null, mission: null, decision: null, bookpiEvidence: null };
  }
  if (mission.record.status === "blocked") {
    return { schema: "tamv.tina.cognitive-plan.v1", allowed: false, reason: "MISSION_BLOCKED", missionStatus: mission.record.status, mission: mission.record, decision: null, bookpiEvidence: null };
  }

  const decision = await runCognitiveDecision(rawInput, options);
  if (!decision.ok) {
    return { schema: "tamv.tina.cognitive-plan.v1", allowed: false, reason: decision.code, missionStatus: mission.record.status, mission: mission.record, decision: null, bookpiEvidence: null };
  }
  const bookpiEvidence = cognitiveDecisionToBookpiEvidence(decision.record);
  return {
    schema: "tamv.tina.cognitive-plan.v1",
    allowed: decision.record.errors.length === 0,
    reason: decision.record.errors.length === 0 ? "DECISION_READY_NON_AUTHORIZING" : "DECISION_HAS_ERRORS",
    missionStatus: mission.record.status,
    mission: mission.record,
    decision: decision.record,
    bookpiEvidence,
  };
}
