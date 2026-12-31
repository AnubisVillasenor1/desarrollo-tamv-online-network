import { canonicalDigest, requireRecord, requireString } from "./canonical-json.ts";

export const GOVERNANCE_ACTION_CONTRACT_VERSION = "TAMV-ACTION-CONTRACT-V1" as const;

export type GovernanceDecision =
  | "ALLOW"
  | "DENY"
  | "APPROVAL_REQUIRED"
  | "DEFER"
  | "MODIFY"
  | "REDACT"
  | "SIMULATE_ONLY"
  | "POLICY_ERROR";

export type EffectClass =
  | "read"
  | "internal_write"
  | "publish"
  | "communication"
  | "payment"
  | "permission_change"
  | "deletion"
  | "model_policy_change";

export type EvidenceState =
  | "declared"
  | "specified"
  | "implemented"
  | "tested"
  | "deployed"
  | "independently_verified";

export interface ActionRequest {
  contract_version: typeof GOVERNANCE_ACTION_CONTRACT_VERSION;
  action_id: string;
  session_id: string;
  tenant_id: string;
  principal_id: string;
  agent_id: string;
  runtime_version: string;
  delegation_chain?: string[];
  purpose: string;
  action: string;
  resource: string;
  destination: string;
  effect_class: EffectClass;
  arguments_digest: string;
  policy_digest: string;
  requested_at: string;
  expires_at?: string;
  evidence_state: EvidenceState;
  // client-supplied flags are never authoritative
  human_approved_claim?: boolean;
}

export interface GovernanceDecisionRecord {
  contract_version: typeof GOVERNANCE_ACTION_CONTRACT_VERSION;
  action_id: string;
  decision: GovernanceDecision;
  reason: string;
  policy_digest: string;
  evaluated_at: string;
  expires_at: string | null;
  requires_human_review: boolean;
  permission_issued: boolean;
  decision_digest: string;
}

const DECISIONS = new Set<GovernanceDecision>([
  "ALLOW","DENY","APPROVAL_REQUIRED","DEFER","MODIFY","REDACT","SIMULATE_ONLY","POLICY_ERROR",
]);

function iso(name: string, value: unknown): string {
  const s = requireString(name, value, 64);
  if (!Number.isFinite(Date.parse(s))) throw new Error(`${name}: invalid ISO timestamp`);
  return s;
}

export function normalizeActionRequest(raw: unknown): ActionRequest {
  const r = requireRecord("action_request", raw) as Record<string, unknown>;
  const effect = requireString("effect_class", r.effect_class, 64) as EffectClass;
  const allowedEffects: EffectClass[] = ["read","internal_write","publish","communication","payment","permission_change","deletion","model_policy_change"];
  if (!allowedEffects.includes(effect)) throw new Error("effect_class: unsupported");
  const evidence = requireString("evidence_state", r.evidence_state, 64) as EvidenceState;
  const allowedEvidence: EvidenceState[] = ["declared","specified","implemented","tested","deployed","independently_verified"];
  if (!allowedEvidence.includes(evidence)) throw new Error("evidence_state: unsupported");
  return {
    contract_version: GOVERNANCE_ACTION_CONTRACT_VERSION,
    action_id: requireString("action_id", r.action_id, 128),
    session_id: requireString("session_id", r.session_id, 128),
    tenant_id: requireString("tenant_id", r.tenant_id, 128),
    principal_id: requireString("principal_id", r.principal_id, 128),
    agent_id: requireString("agent_id", r.agent_id, 128),
    runtime_version: requireString("runtime_version", r.runtime_version, 128),
    delegation_chain: Array.isArray(r.delegation_chain) ? r.delegation_chain.filter((x): x is string => typeof x === "string") : [],
    purpose: requireString("purpose", r.purpose, 256),
    action: requireString("action", r.action, 128),
    resource: requireString("resource", r.resource, 512),
    destination: requireString("destination", r.destination, 512),
    effect_class: effect,
    arguments_digest: requireString("arguments_digest", r.arguments_digest, 128),
    policy_digest: requireString("policy_digest", r.policy_digest, 128),
    requested_at: iso("requested_at", r.requested_at),
    expires_at: r.expires_at === undefined ? undefined : iso("expires_at", r.expires_at),
    evidence_state: evidence,
    human_approved_claim: r.human_approved_claim === true,
  };
}

export function evaluateActionContract(input: {
  request: ActionRequest;
  policyKnown: boolean;
  policyAllows: boolean;
  identityVerified: boolean;
  revocationChecked: boolean;
  humanApprovalVerified: boolean;
  evaluated_at: string;
}): GovernanceDecisionRecord {
  const evaluatedAt = iso("evaluated_at", input.evaluated_at);
  const req = input.request;
  let decision: GovernanceDecision;
  let reason: string;

  // Fail-closed: unknown policy/identity/revocation => POLICY_ERROR (no effect)
  if (!input.policyKnown || !input.identityVerified || !input.revocationChecked) {
    decision = "POLICY_ERROR";
    reason = "DEFAULT=DENY: policy/identity/revocation state is not fully verified.";
  } else if (req.human_approved_claim && !input.humanApprovalVerified) {
    // Client claim is never authoritative.
    decision = "APPROVAL_REQUIRED";
    reason = "Client approval claim is not authoritative; verified human approval required.";
  } else if (!input.policyAllows) {
    decision = "DENY";
    reason = "Policy denies requested action.";
  } else if (["payment","permission_change","deletion","publish","communication","model_policy_change"].includes(req.effect_class) && !input.humanApprovalVerified) {
    decision = "APPROVAL_REQUIRED";
    reason = "High-impact effect requires verified human approval before execution.";
  } else {
    decision = "ALLOW";
    reason = "Policy allows action with verified identity and revocation checks.";
  }

  const body = {
    contract_version: GOVERNANCE_ACTION_CONTRACT_VERSION,
    action_id: req.action_id,
    decision,
    reason,
    policy_digest: req.policy_digest,
    evaluated_at: evaluatedAt,
    expires_at: req.expires_at ?? null,
    requires_human_review: decision === "APPROVAL_REQUIRED" || (decision as GovernanceDecision) === "DEFER",
    permission_issued: decision === "ALLOW",
  };
  return { ...body, decision_digest: canonicalDigest("TAMV-GOVERNANCE-DECISION-V1", body) };
}

export function assertExecutionPermission(record: GovernanceDecisionRecord, nowIso: string): void {
  if (!DECISIONS.has(record.decision)) throw new Error("Unknown governance decision.");
  if (record.decision !== "ALLOW" || !record.permission_issued) {
    throw new Error(`Execution blocked: decision=${record.decision}`);
  }
  const now = Date.parse(iso("now", nowIso));
  const evaluated = Date.parse(iso("evaluated_at", record.evaluated_at));
  if (now < evaluated) throw new Error("Execution blocked: clock skew.");
  if (record.expires_at) {
    const exp = Date.parse(iso("expires_at", record.expires_at));
    if (now >= exp) throw new Error("Execution blocked: permission expired.");
  }
}
