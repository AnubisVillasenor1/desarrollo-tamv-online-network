import { createHash } from "node:crypto";
import { canonicalJson } from "../../governance/canonical-json.ts";

export type TinaRisk = "low" | "medium" | "high" | "critical";
export type TinaMissionState = "planned" | "blocked" | "review_required";
export type TinaPolicyInput = {
  requestId: string;
  missionStatus: TinaMissionState;
  risk: TinaRisk;
  action: "analyze" | "read" | "write" | "publish" | "transfer" | "delete" | "execute";
  decisionErrors: readonly string[];
  evidenceRequired: boolean;
  evidenceRefs: readonly string[];
  evidenceRefsVerified: boolean;
  humanApproved: boolean;
  modelOutputRequestedAsAuthorization: boolean;
};
export type TinaPolicyDecision = {
  schema: "tamv.tina.policy-decision.v1";
  policyVersion: "2026-12-23.1";
  requestId: string;
  outcome: "allow_analysis" | "require_review" | "deny";
  reasons: string[];
  actionAuthorized: false;
  inputDigest: string;
  traceHash: string;
};

const MUTATING_ACTIONS = new Set<TinaPolicyInput["action"]>(["write", "publish", "transfer", "delete", "execute"]);
const VALID_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/** Deterministic, deny-by-default policy. This gate never authorizes side effects. */
export function evaluateTinaPolicy(input: TinaPolicyInput): TinaPolicyDecision {
  const reasons: string[] = [];
  if (!VALID_ID.test(input.requestId)) reasons.push("INVALID_REQUEST_ID");
  if (input.missionStatus === "blocked") reasons.push("MISSION_BLOCKED");
  if (input.missionStatus === "review_required") reasons.push("MISSION_REVIEW_REQUIRED");
  if (input.decisionErrors.length) reasons.push("COGNITIVE_DECISION_HAS_ERRORS");
  if (input.modelOutputRequestedAsAuthorization) reasons.push("MODEL_OUTPUT_IS_NOT_AUTHORIZATION");
  if (input.evidenceRequired && !input.evidenceRefs.length) reasons.push("REQUIRED_EVIDENCE_MISSING");
  if (input.evidenceRefs.length && !input.evidenceRefsVerified) reasons.push("EVIDENCE_REFERENCES_UNVERIFIED");
  if (new Set(input.evidenceRefs).size !== input.evidenceRefs.length) reasons.push("DUPLICATE_EVIDENCE_REFERENCE");
  if ((input.risk === "high" || input.risk === "critical") && !input.humanApproved) reasons.push("HUMAN_APPROVAL_REQUIRED");
  if (input.risk === "critical" && MUTATING_ACTIONS.has(input.action)) reasons.push("CRITICAL_SIDE_EFFECT_FORBIDDEN");
  if (MUTATING_ACTIONS.has(input.action)) reasons.push("SIDE_EFFECT_REQUIRES_SEPARATE_AUTHORIZATION");

  const hardDeny = reasons.some((r) => [
    "INVALID_REQUEST_ID", "MISSION_BLOCKED", "COGNITIVE_DECISION_HAS_ERRORS",
    "MODEL_OUTPUT_IS_NOT_AUTHORIZATION", "REQUIRED_EVIDENCE_MISSING",
    "EVIDENCE_REFERENCES_UNVERIFIED", "DUPLICATE_EVIDENCE_REFERENCE",
    "CRITICAL_SIDE_EFFECT_FORBIDDEN",
  ].includes(r));
  const outcome: TinaPolicyDecision["outcome"] = hardDeny ? "deny" : reasons.length ? "require_review" : "allow_analysis";
  const unsigned = {
    schema: "tamv.tina.policy-decision.v1" as const,
    policyVersion: "2026-12-23.1" as const,
    requestId: input.requestId,
    outcome,
    reasons,
    actionAuthorized: false as const,
  };
  const inputDigest = createHash("sha256").update(canonicalJson(input)).digest("hex");
  const traceHash = createHash("sha256").update(canonicalJson({ ...unsigned, inputDigest })).digest("hex");
  return { ...unsigned, inputDigest, traceHash };
}
