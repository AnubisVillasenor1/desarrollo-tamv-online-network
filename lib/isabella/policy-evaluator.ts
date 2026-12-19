// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
//
// Invariantes: CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE ≠ LEARNING ≠ PRODUCTION
// ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY   (fail-closed)
import { sign as cryptoSign, verify as cryptoVerify, type KeyObject } from "node:crypto";
import { canonicalize, keyIdOf, type AibomVerification } from "./aibom-generator.ts";
import type { DriftStatus } from "./drift-detector.ts";

export type Operation = "INFERENCE" | "RETRAINING" | "ROLLBACK" | "PROMOTE_PRODUCTION" | "AIBOM_REGISTER";
export type Factor = "IDENTITY" | "AUTHORITY" | "POLICY" | "EVIDENCE" | "SAFETY";
export type ModelStatus = "STAGING" | "PRODUCTION" | "DEPRECATED" | "ISOLATED";

export const HEARTBEAT_MAX_AGE_MS = 120_000;
export const CLOCK_SKEW_MS = 30_000;
export const MAX_ASSERTION_TTL_MS = 600_000;

export interface ActorAssertion {
  readonly actorId: string;
  readonly audience: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly nonce: string;
  readonly keyId: string;
  readonly signature: string;
}

export interface Grant {
  readonly actorId: string;
  readonly operation: Operation;
  readonly modelId: string;
  readonly expiresAt: string | null;
}

export interface Approval {
  readonly approverId: string;
  readonly signatureVerified: boolean;
}

export interface PolicyInput {
  readonly operation: Operation;
  readonly now: Date;
  readonly actorId: string;
  readonly assertion: ActorAssertion | null;
  readonly expectedAudience: string;
  readonly nonceAlreadyUsed: boolean;
  readonly trustedActorKeys: ReadonlyMap<string, KeyObject>;
  readonly declaredCapabilities: readonly string[];
  readonly grants: readonly Grant[];
  readonly approvals: readonly Approval[];
  readonly model: {
    readonly id: string;
    readonly status: ModelStatus;
    readonly isActive: boolean;
    readonly weightsSha256: string;
  };
  readonly federatedExecutionEnabled: boolean;
  readonly prohibitedOperations: readonly Operation[];
  readonly aibom: AibomVerification | null;
  readonly msrTransactionId: string | null;
  readonly evaluation: { readonly passed: boolean; readonly reportSha256: string } | null;
  readonly svpPassed: boolean;
  readonly staticAuditPassed: boolean;
  readonly driftStatus: DriftStatus;
  readonly heartbeat: { readonly operational: boolean; readonly lastVerifiedAt: string | null };
}

export interface FactorResult {
  readonly value: 0 | 1;
  readonly reasons: readonly string[];
}

export type CircuitBreaker = "HEARTBEAT_LOSS" | "AIBOM_INTEGRITY" | "CRITICAL_DRIFT";

export interface PolicyDecision {
  readonly allow: 0 | 1;
  readonly verdict: "ALLOW" | "DENY";
  readonly factors: Readonly<Record<Factor, FactorResult>>;
  readonly failedFactors: readonly Factor[];
  readonly breakers: readonly CircuitBreaker[];
  readonly setOperationalFalse: boolean;
  readonly fallback: "LOCAL_EXTRACTIVE" | null;
  readonly evaluatedAt: string;
}

export function assertionPayload(a: Omit<ActorAssertion, "signature">): string {
  return canonicalize({
    actorId: a.actorId,
    audience: a.audience,
    expiresAt: a.expiresAt,
    issuedAt: a.issuedAt,
    keyId: a.keyId,
    nonce: a.nonce,
  });
}

export function signActorAssertion(
  fields: Omit<ActorAssertion, "signature" | "keyId">,
  privateKey: KeyObject,
  publicKey: KeyObject,
): ActorAssertion {
  const keyId = keyIdOf(publicKey);
  const unsigned = { ...fields, keyId };
  const signature = cryptoSign(null, Buffer.from(assertionPayload(unsigned), "utf8"), privateKey).toString("base64");
  return { ...unsigned, signature };
}

function res(reasons: string[]): FactorResult {
  return { value: reasons.length === 0 ? 1 : 0, reasons };
}

function identity(i: PolicyInput): FactorResult {
  const r: string[] = [];
  const a = i.assertion;
  if (!a) return res(["IDENTITY_ASSERTION_MISSING"]);
  const key = i.trustedActorKeys.get(a.keyId);
  if (!key) r.push("IDENTITY_KEY_UNTRUSTED");
  const sig = Buffer.from(a.signature, "base64");
  if (sig.length !== 64) r.push("IDENTITY_SIGNATURE_MALFORMED");
  else if (key && !cryptoVerify(null, Buffer.from(assertionPayload(a), "utf8"), key, sig)) r.push("IDENTITY_SIGNATURE_INVALID");
  if (a.actorId !== i.actorId) r.push("IDENTITY_ACTOR_MISMATCH");
  if (a.audience !== i.expectedAudience) r.push("IDENTITY_AUDIENCE_MISMATCH");
  if (!a.nonce) r.push("IDENTITY_NONCE_MISSING");
  if (i.nonceAlreadyUsed) r.push("IDENTITY_REPLAY_DETECTED");
  const iat = Date.parse(a.issuedAt);
  const exp = Date.parse(a.expiresAt);
  const now = i.now.getTime();
  if (Number.isNaN(iat) || Number.isNaN(exp)) r.push("IDENTITY_TIMESTAMP_INVALID");
  else {
    if (iat - CLOCK_SKEW_MS > now) r.push("IDENTITY_ISSUED_IN_FUTURE");
    if (exp < now) r.push("IDENTITY_EXPIRED");
    if (exp <= iat) r.push("IDENTITY_WINDOW_INVALID");
    else if (exp - iat > MAX_ASSERTION_TTL_MS) r.push("IDENTITY_WINDOW_TOO_LONG");
  }
  return res(r);
}

function authority(i: PolicyInput): FactorResult {
  const r: string[] = [];
  const now = i.now.getTime();
  const grant = i.grants.find(
    (g) =>
      g.actorId === i.actorId &&
      g.operation === i.operation &&
      (g.modelId === "*" || g.modelId === i.model.id) &&
      (g.expiresAt === null || Date.parse(g.expiresAt) > now),
  );
  if (!grant) r.push("AUTHORITY_GRANT_MISSING");
  if (i.operation === "PROMOTE_PRODUCTION") {
    const independent = i.approvals.filter((a) => a.signatureVerified && a.approverId !== i.actorId);
    if (independent.length < 1) r.push("AUTHORITY_INDEPENDENT_APPROVAL_MISSING");
  }
  return res(r);
}

function policy(i: PolicyInput): FactorResult {
  const r: string[] = [];
  if (!i.federatedExecutionEnabled) r.push("POLICY_FEDERATED_EXECUTION_DISABLED");
  if (i.prohibitedOperations.includes(i.operation)) r.push("POLICY_OPERATION_PROHIBITED");
  if (i.model.status === "ISOLATED") r.push("POLICY_MODEL_ISOLATED");
  if (i.model.status === "DEPRECATED" && i.operation !== "ROLLBACK") r.push("POLICY_MODEL_DEPRECATED");
  if (i.operation === "INFERENCE" && !(i.model.isActive && i.model.status === "PRODUCTION")) r.push("POLICY_MODEL_NOT_ACTIVE_IN_PRODUCTION");
  if (i.operation === "PROMOTE_PRODUCTION" && i.model.status !== "STAGING") r.push("POLICY_PROMOTION_REQUIRES_STAGING");
  if (i.operation === "ROLLBACK" && i.model.status === "ISOLATED") r.push("POLICY_ROLLBACK_TARGET_ISOLATED");
  return res(r);
}

function evidence(i: PolicyInput): FactorResult {
  const r: string[] = [];
  if (!i.aibom) r.push("EVIDENCE_AIBOM_MISSING");
  else {
    if (!i.aibom.valid) r.push(...i.aibom.reasons);
    if (i.aibom.valid && i.aibom.weightsSha256 !== i.model.weightsSha256) r.push("AIBOM_WEIGHTS_MISMATCH");
  }
  if (!i.msrTransactionId || i.msrTransactionId.trim().length === 0) r.push("EVIDENCE_MSR_TRANSACTION_MISSING");
  if (i.operation === "PROMOTE_PRODUCTION" && !(i.evaluation && i.evaluation.passed)) r.push("EVIDENCE_EVALUATION_REQUIRED_FOR_PRODUCTION");
  return res(r);
}

function safety(i: PolicyInput): FactorResult {
  const r: string[] = [];
  if (!i.svpPassed) r.push("SAFETY_SVP_GATE_FAILED");
  if (!i.staticAuditPassed) r.push("SAFETY_STATIC_AUDIT_FAILED");
  const driftGated = i.operation === "INFERENCE" || i.operation === "PROMOTE_PRODUCTION";
  if (driftGated) {
    if (i.driftStatus === "CRITICAL") r.push("SAFETY_DRIFT_CRITICAL");
    else if (i.driftStatus === "UNKNOWN") r.push("SAFETY_DRIFT_UNKNOWN");
  }
  if (!i.heartbeat.operational) r.push("SAFETY_NOT_OPERATIONAL");
  const hb = i.heartbeat.lastVerifiedAt ? Date.parse(i.heartbeat.lastVerifiedAt) : Number.NaN;
  if (Number.isNaN(hb)) r.push("SAFETY_HEARTBEAT_MISSING");
  else {
    const age = i.now.getTime() - hb;
    if (age > HEARTBEAT_MAX_AGE_MS) r.push("SAFETY_HEARTBEAT_LOSS");
    if (age < -CLOCK_SKEW_MS) r.push("SAFETY_HEARTBEAT_FUTURE");
  }
  return res(r);
}

const FACTORS: readonly Factor[] = ["IDENTITY", "AUTHORITY", "POLICY", "EVIDENCE", "SAFETY"];

function deriveBreakers(factors: Readonly<Record<Factor, FactorResult>>): CircuitBreaker[] {
  const all = FACTORS.flatMap((f) => factors[f].reasons);
  const out: CircuitBreaker[] = [];
  if (all.some((c) => c.startsWith("SAFETY_HEARTBEAT_") || c === "SAFETY_NOT_OPERATIONAL")) out.push("HEARTBEAT_LOSS");
  if (all.some((c) => c.startsWith("AIBOM_") || c === "EVIDENCE_AIBOM_MISSING")) out.push("AIBOM_INTEGRITY");
  if (all.includes("SAFETY_DRIFT_CRITICAL")) out.push("CRITICAL_DRIFT");
  return out;
}

export function evaluatePolicy(input: PolicyInput): PolicyDecision {
  const evaluatedAt = new Date().toISOString();
  try {
    const factors: Record<Factor, FactorResult> = {
      IDENTITY: identity(input),
      AUTHORITY: authority(input),
      POLICY: policy(input),
      EVIDENCE: evidence(input),
      SAFETY: safety(input),
    };
    const product = factors.IDENTITY.value * factors.AUTHORITY.value * factors.POLICY.value * factors.EVIDENCE.value * factors.SAFETY.value;
    const allow: 0 | 1 = product === 1 ? 1 : 0;
    const breakers = deriveBreakers(factors);
    return {
      allow,
      verdict: allow === 1 ? "ALLOW" : "DENY",
      factors,
      failedFactors: FACTORS.filter((f) => factors[f].value === 0),
      breakers,
      setOperationalFalse: allow === 0 && breakers.length > 0,
      fallback: allow === 0 && input.operation === "INFERENCE" ? "LOCAL_EXTRACTIVE" : null,
      evaluatedAt,
    };
  } catch {
    const dead: FactorResult = { value: 0, reasons: ["EVALUATION_INTERNAL_ERROR"] };
    return {
      allow: 0,
      verdict: "DENY",
      factors: { IDENTITY: dead, AUTHORITY: dead, POLICY: dead, EVIDENCE: dead, SAFETY: dead },
      failedFactors: [...FACTORS],
      breakers: [],
      setOperationalFalse: true,
      fallback: input?.operation === "INFERENCE" ? "LOCAL_EXTRACTIVE" : null,
      evaluatedAt,
    };
  }
}
