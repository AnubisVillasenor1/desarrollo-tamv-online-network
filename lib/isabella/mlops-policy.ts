import { ISABELLA_ML_STATIC_AUDIT_ATTESTATION_SHA256 } from "./ml-static-audit-attestation.generated.ts";
import type { PoolClient } from "pg";

const FEDERATIONS = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"] as const;
const HEARTBEAT_MAX_AGE_SECONDS = 120;
const DRIFT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const PSI_MAX = 0.25;
const KS_P_MIN = 0.01;

export interface MLOpsPolicyInput {
  identityVerified: boolean;
  authorityGranted: boolean;
  policyCompliant: boolean;
  evidenceValidated: boolean;
  safetyPassed: boolean;
  safetyReasons?: string[];
}

export interface MLOpsPolicyVerdict {
  allowed: boolean;
  allowProduct: 0 | 1;
  equation: string;
  factors: Record<"IDENTITY" | "AUTHORITY" | "POLICY" | "EVIDENCE" | "SAFETY", 0 | 1>;
  failedFactors: string[];
  reasons: string[];
  timestamp: string;
}

export function evaluateMLOpsPolicy(input: MLOpsPolicyInput): MLOpsPolicyVerdict {
  const factors = {
    IDENTITY: input.identityVerified === true ? 1 as const : 0 as const,
    AUTHORITY: input.authorityGranted === true ? 1 as const : 0 as const,
    POLICY: input.policyCompliant === true ? 1 as const : 0 as const,
    EVIDENCE: input.evidenceValidated === true ? 1 as const : 0 as const,
    SAFETY: input.safetyPassed === true ? 1 as const : 0 as const,
  };
  const bits = [factors.IDENTITY, factors.AUTHORITY, factors.POLICY, factors.EVIDENCE, factors.SAFETY];
  const allowProduct = bits.every((bit) => bit === 1) ? 1 : 0;
  const failedFactors = Object.entries(factors).filter(([, value]) => value === 0).map(([key]) => key);
  const reasons = failedFactors.map((factor) => factor + "_FACTOR_FAILED");
  if (factors.SAFETY === 0) reasons.push(...(input.safetyReasons ?? ["OPERATIONAL_SAFETY_UNVERIFIED"]));
  return {
    allowed: allowProduct === 1,
    allowProduct,
    equation: "ALLOW = " + bits.join(" × ") + " = " + allowProduct,
    factors,
    failedFactors,
    reasons: [...new Set(reasons)],
    timestamp: new Date().toISOString(),
  };
}

export interface MLOpsOperationalSafety {
  allowed: boolean;
  heartbeatFresh: boolean;
  heartbeat: Array<{ federationCode: string; activeNodes: number; freshNodes: number; staleNodes: number }>;
  driftSafe: boolean;
  drift: { sampleCount: number; psiMax: number | null; ksPMin: number | null; evaluatedAt: string | null; ageSeconds: number | null };
  staticAuditVerified: boolean;
  reasons: string[];
}

/**
 * Read safety evidence from PostgreSQL inside the caller's transaction.
 * No request-provided heartbeat, drift metrics, or audit flags are trusted.
 */
export async function inspectMLOpsOperationalSafety(client: PoolClient, modelId: string): Promise<MLOpsOperationalSafety> {
  const heartbeatResult = await client.query(
    `SELECT d.federation_code,
            (COUNT(n.node_id) FILTER (WHERE n.status = 'active'))::int AS active_nodes,
            (COUNT(n.node_id) FILTER (WHERE n.status = 'active'
              AND n.last_seen_at >= clock_timestamp() - ($1 * interval '1 second')))::int AS fresh_nodes,
            (COUNT(n.node_id) FILTER (WHERE n.status = 'active'
              AND (n.last_seen_at IS NULL OR n.last_seen_at < clock_timestamp() - ($1 * interval '1 second'))))::int AS stale_nodes
       FROM public.tamv_federation_domains d
       LEFT JOIN public.tamv_federation_nodes n
         ON n.profile_id = d.profile_id AND n.federation_code = d.federation_code
      WHERE d.profile_id = 'tamv-hepta-operational-v2' AND d.status = 'active'
      GROUP BY d.federation_code
      ORDER BY d.federation_code`,
    [HEARTBEAT_MAX_AGE_SECONDS],
  );
  const heartbeat = heartbeatResult.rows.map((row) => ({
    federationCode: String(row.federation_code),
    activeNodes: Number(row.active_nodes),
    freshNodes: Number(row.fresh_nodes),
    staleNodes: Number(row.stale_nodes),
  }));
  const heartbeatFresh = heartbeat.length === FEDERATIONS.length && FEDERATIONS.every((code) => {
    const row = heartbeat.find((item) => item.federationCode === code);
    return Boolean(row && row.activeNodes > 0 && row.freshNodes > 0 && row.staleNodes === 0);
  });

  const driftResult = await client.query(
    `WITH latest AS (
       SELECT MAX(evaluated_at) AS evaluated_at
         FROM public.isabella_drift_events
        WHERE model_id = $1
     )
     SELECT COUNT(*)::int AS sample_count,
            COALESCE(BOOL_AND(e.drift_detected = false
              AND e.psi_score <= $2 AND e.ks_p_value >= $3), false) AS safe,
            MAX(e.evaluated_at) AS evaluated_at,
            MAX(e.psi_score) AS psi_max,
            MIN(e.ks_p_value) AS ks_p_min
       FROM public.isabella_drift_events e
       JOIN latest l ON e.evaluated_at = l.evaluated_at
      WHERE e.model_id = $1`,
    [modelId, PSI_MAX, KS_P_MIN],
  );
  const row = driftResult.rows[0] ?? {};
  const sampleCount = Number(row.sample_count ?? 0);
  const evaluatedAtMs = row.evaluated_at ? new Date(row.evaluated_at).getTime() : Number.NaN;
  const ageMs = Date.now() - evaluatedAtMs;
  const driftAgeValid = Number.isFinite(evaluatedAtMs) && ageMs >= -30_000 && ageMs <= DRIFT_MAX_AGE_MS;
  const driftSafe = sampleCount > 0 && row.safe === true && driftAgeValid;
  const suppliedAuditHash = process.env.ISABELLA_ML_STATIC_AUDIT_SHA256 ?? "";
  const staticAuditVerified = process.env.ISABELLA_ML_STATIC_AUDIT_VERIFIED === "true" &&
    /^[a-f0-9]{64}$/.test(suppliedAuditHash) &&
    suppliedAuditHash === ISABELLA_ML_STATIC_AUDIT_ATTESTATION_SHA256;

  const reasons: string[] = [];
  if (!heartbeatFresh) reasons.push("HEPTA_HEARTBEAT_STALE_OR_FEDERATION_MISSING");
  if (sampleCount === 0) reasons.push("DRIFT_BASELINE_NOT_EVALUATED");
  else if (!driftAgeValid) reasons.push("DRIFT_EVIDENCE_STALE");
  else if (row.safe !== true) reasons.push("DRIFT_SAFETY_THRESHOLD_FAILED");
  if (!staticAuditVerified) reasons.push("STATIC_AUDIT_ATTESTATION_MISSING");

  return {
    allowed: heartbeatFresh && driftSafe && staticAuditVerified,
    heartbeatFresh,
    heartbeat,
    driftSafe,
    drift: {
      sampleCount,
      psiMax: row.psi_max === null || row.psi_max === undefined ? null : Number(row.psi_max),
      ksPMin: row.ks_p_min === null || row.ks_p_min === undefined ? null : Number(row.ks_p_min),
      evaluatedAt: Number.isFinite(evaluatedAtMs) ? new Date(evaluatedAtMs).toISOString() : null,
      ageSeconds: Number.isFinite(ageMs) ? Math.max(0, Math.floor(ageMs / 1000)) : null,
    },
    staticAuditVerified,
    reasons,
  };
}
