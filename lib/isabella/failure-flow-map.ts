// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import type { CircuitBreaker, Factor } from "./policy-evaluator.ts";

export type FederationId = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";
export type FailureAction = "DENY" | "DENY_AND_FALLBACK" | "ISOLATE_MODEL" | "ENQUEUE_RETRAIN" | "REVOKE_NODE";

export interface FailureFlow {
  readonly code: string;
  readonly factor: Factor;
  readonly breaker: CircuitBreaker | null;
  readonly detectedIn: FederationId;
  readonly propagatesTo: readonly FederationId[];
  readonly bookpiEvent: string;
  readonly action: FailureAction;
}

export const FAILURE_FLOWS: readonly FailureFlow[] = [
  { code: "IDENTITY_SIGNATURE_INVALID", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_REPLAY_DETECTED", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2", "F4", "F6"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_EXPIRED", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "AUTHORITY_GRANT_MISSING", factor: "AUTHORITY", breaker: null, detectedIn: "F2", propagatesTo: ["F4", "F7"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "AUTHORITY_INDEPENDENT_APPROVAL_MISSING", factor: "AUTHORITY", breaker: null, detectedIn: "F2", propagatesTo: ["F7", "F4"], bookpiEvent: "ISABELLA_HUMAN_REVIEW_REQUIRED", action: "DENY" },
  { code: "POLICY_MODEL_ISOLATED", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F5", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "POLICY_FEDERATED_EXECUTION_DISABLED", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F3", "F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK" },
  { code: "AIBOM_SIGNATURE_INVALID", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5", "F6"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "AIBOM_WEIGHTS_MISMATCH", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5", "F6"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "AIBOM_SIGNER_UNTRUSTED", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F1", "F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "ISOLATE_MODEL" },
  { code: "EVIDENCE_AIBOM_MISSING", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "SAFETY_SVP_GATE_FAILED", factor: "SAFETY", breaker: null, detectedIn: "F5", propagatesTo: ["F2", "F3", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "SAFETY_DRIFT_CRITICAL", factor: "SAFETY", breaker: "CRITICAL_DRIFT", detectedIn: "F5", propagatesTo: ["F3", "F2", "F4", "F7"], bookpiEvent: "ISABELLA_DRIFT_DETECTED", action: "ENQUEUE_RETRAIN" },
  { code: "SAFETY_DRIFT_UNKNOWN", factor: "SAFETY", breaker: null, detectedIn: "F5", propagatesTo: ["F3"], bookpiEvent: "ISABELLA_DRIFT_DETECTED", action: "DENY" },
  { code: "SAFETY_HEARTBEAT_LOSS", factor: "SAFETY", breaker: "HEARTBEAT_LOSS", detectedIn: "F6", propagatesTo: ["F3", "F5", "F7", "F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK" },
  { code: "SAFETY_HEARTBEAT_MISSING", factor: "SAFETY", breaker: "HEARTBEAT_LOSS", detectedIn: "F6", propagatesTo: ["F3", "F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK" },
  { code: "EVALUATION_INTERNAL_ERROR", factor: "SAFETY", breaker: null, detectedIn: "F2", propagatesTo: ["F3", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK" },

  // Cobertura completa de fallos del motor criptográfico y de gobernanza.
  { code: "IDENTITY_ASSERTION_MISSING", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_KEY_UNTRUSTED", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_SIGNATURE_MALFORMED", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_ACTOR_MISMATCH", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_AUDIENCE_MISMATCH", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_NONCE_MISSING", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_TIMESTAMP_INVALID", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_ISSUED_IN_FUTURE", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "IDENTITY_WINDOW_INVALID", factor: "IDENTITY", breaker: null, detectedIn: "F1", propagatesTo: ["F2"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "POLICY_OPERATION_PROHIBITED", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "POLICY_MODEL_DEPRECATED", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "POLICY_MODEL_NOT_ACTIVE_IN_PRODUCTION", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "POLICY_PROMOTION_REQUIRES_STAGING", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F4", "F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "POLICY_ROLLBACK_TARGET_ISOLATED", factor: "POLICY", breaker: null, detectedIn: "F2", propagatesTo: ["F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "AIBOM_ALGORITHM_UNSUPPORTED", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "AIBOM_HASH_MISMATCH", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5", "F6"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "AIBOM_SIGNATURE_MALFORMED", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "AIBOM_WEIGHTS_HASH_MISSING", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "AIBOM_VERIFICATION_ERROR", factor: "EVIDENCE", breaker: "AIBOM_INTEGRITY", detectedIn: "F4", propagatesTo: ["F2", "F5"], bookpiEvent: "ISABELLA_MODEL_ROLLBACK", action: "ISOLATE_MODEL" },
  { code: "EVIDENCE_MSR_TRANSACTION_MISSING", factor: "EVIDENCE", breaker: null, detectedIn: "F4", propagatesTo: ["F2", "F6"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "EVIDENCE_EVALUATION_REQUIRED_FOR_PRODUCTION", factor: "EVIDENCE", breaker: null, detectedIn: "F4", propagatesTo: ["F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "SAFETY_STATIC_AUDIT_FAILED", factor: "SAFETY", breaker: null, detectedIn: "F5", propagatesTo: ["F2", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY" },
  { code: "SAFETY_NOT_OPERATIONAL", factor: "SAFETY", breaker: "HEARTBEAT_LOSS", detectedIn: "F6", propagatesTo: ["F3", "F5", "F7"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK" },
  { code: "SAFETY_HEARTBEAT_FUTURE", factor: "SAFETY", breaker: "HEARTBEAT_LOSS", detectedIn: "F6", propagatesTo: ["F3", "F5"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK" },
];

const PREFIX_DEFAULTS: readonly { prefix: string; factor: Factor; at: FederationId; breaker: CircuitBreaker | null; action: FailureAction }[] = [
  { prefix: "IDENTITY_", factor: "IDENTITY", at: "F1", breaker: null, action: "DENY" },
  { prefix: "AUTHORITY_", factor: "AUTHORITY", at: "F2", breaker: null, action: "DENY" },
  { prefix: "POLICY_", factor: "POLICY", at: "F2", breaker: null, action: "DENY" },
  { prefix: "AIBOM_", factor: "EVIDENCE", at: "F4", breaker: "AIBOM_INTEGRITY", action: "ISOLATE_MODEL" },
  { prefix: "EVIDENCE_", factor: "EVIDENCE", at: "F4", breaker: null, action: "DENY" },
  { prefix: "SAFETY_HEARTBEAT", factor: "SAFETY", at: "F6", breaker: "HEARTBEAT_LOSS", action: "DENY_AND_FALLBACK" },
  { prefix: "SAFETY_NOT_OPERATIONAL", factor: "SAFETY", at: "F6", breaker: "HEARTBEAT_LOSS", action: "DENY_AND_FALLBACK" },
  { prefix: "SAFETY_", factor: "SAFETY", at: "F5", breaker: null, action: "DENY" },
  { prefix: "SVP_", factor: "SAFETY", at: "F5", breaker: null, action: "DENY" },
  { prefix: "HEARTBEAT_", factor: "SAFETY", at: "F6", breaker: null, action: "DENY" },
];

export function classifyFailure(code: string): FailureFlow & { readonly derived: boolean } {
  const exact = FAILURE_FLOWS.find((f) => f.code === code);
  if (exact) return { ...exact, derived: false };
  const p = PREFIX_DEFAULTS.find((d) => code.startsWith(d.prefix));
  if (p) return { code, factor: p.factor, breaker: p.breaker, detectedIn: p.at, propagatesTo: ["F2", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: p.action, derived: true };
  return { code, factor: "SAFETY", breaker: null, detectedIn: "F2", propagatesTo: ["F3", "F4"], bookpiEvent: "ISABELLA_POLICY_EVALUATED", action: "DENY_AND_FALLBACK", derived: true };
}

export function flowsFor(codes: readonly string[]): FailureFlow[] {
  return codes.map((code) => classifyFailure(code));
}

export interface FlowGraph {
  readonly nodes: readonly { id: string; label: string; kind: "federation" | "failure" | "breaker" | "event" | "action" }[];
  readonly edges: readonly { from: string; to: string; label: string }[];
}

export function toGraph(flows: readonly FailureFlow[] = FAILURE_FLOWS): FlowGraph {
  const nodes = new Map<string, FlowGraph["nodes"][number]>();
  const edges: { from: string; to: string; label: string }[] = [];
  for (const f of flows) {
    nodes.set(f.detectedIn, { id: f.detectedIn, label: f.detectedIn, kind: "federation" });
    nodes.set(f.code, { id: f.code, label: f.code, kind: "failure" });
    nodes.set(f.bookpiEvent, { id: f.bookpiEvent, label: f.bookpiEvent, kind: "event" });
    nodes.set(`action:${f.action}`, { id: `action:${f.action}`, label: f.action, kind: "action" });
    edges.push({ from: f.detectedIn, to: f.code, label: "detecta" });
    edges.push({ from: f.code, to: f.bookpiEvent, label: "registra" });
    edges.push({ from: f.code, to: `action:${f.action}`, label: "ejecuta" });
    if (f.breaker) {
      nodes.set(`breaker:${f.breaker}`, { id: `breaker:${f.breaker}`, label: f.breaker, kind: "breaker" });
      edges.push({ from: f.code, to: `breaker:${f.breaker}`, label: "dispara" });
    }
    for (const t of f.propagatesTo) {
      nodes.set(t, { id: t, label: t, kind: "federation" });
      edges.push({ from: f.code, to: t, label: "propaga" });
    }
  }
  return { nodes: [...nodes.values()], edges };
}
