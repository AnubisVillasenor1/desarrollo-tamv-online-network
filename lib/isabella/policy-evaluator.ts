/**
 * PolicyEvaluator — deterministic fail-closed ALLOW equation for Isabella ML.
 *
 * ALLOW = IDENTITY × AUTHORITY × POLICY × EVIDENCE × SAFETY
 *
 * SAFETY is only 1 when the caller's safety flag is true, the federated
 * heartbeat is at most 120 seconds old and the PSI drift score is at most
 * 0.25. Any zero factor collapses the product to 0 and the operation is
 * denied. This module is pure: it never reads the database or the clock.
 */

export type PolicyFactorName = "IDENTITY" | "AUTHORITY" | "POLICY" | "EVIDENCE" | "SAFETY";

export interface PolicyEvaluationInput {
  identityVerified: boolean;
  authorityGranted: boolean;
  policyCompliant: boolean;
  evidenceValidated: boolean;
  safetyPassed: boolean;
  heartbeatAgeSeconds: number;
  psiScore: number;
}

export interface PolicyEvaluationResult {
  allow: boolean;
  allowProduct: 0 | 1;
  equation: string;
  factors: Record<PolicyFactorName, 0 | 1>;
  failedFactor?: PolicyFactorName;
  reasons: string[];
}

export class PolicyEvaluator {
  public static readonly HEARTBEAT_MAX_AGE_SECONDS = 120;
  public static readonly PSI_MAX = 0.25;

  public static evaluate(input: PolicyEvaluationInput): PolicyEvaluationResult {
    const identityOk = input.identityVerified === true;
    const authorityOk = input.authorityGranted === true;
    const policyOk = input.policyCompliant === true;
    const evidenceOk = input.evidenceValidated === true;
    const heartbeatOk =
      Number.isFinite(input.heartbeatAgeSeconds) &&
      input.heartbeatAgeSeconds >= 0 &&
      input.heartbeatAgeSeconds <= PolicyEvaluator.HEARTBEAT_MAX_AGE_SECONDS;
    const driftOk =
      Number.isFinite(input.psiScore) && input.psiScore >= 0 && input.psiScore <= PolicyEvaluator.PSI_MAX;
    const safetyOk = input.safetyPassed === true && heartbeatOk && driftOk;

    const factors: Record<PolicyFactorName, 0 | 1> = {
      IDENTITY: identityOk ? 1 : 0,
      AUTHORITY: authorityOk ? 1 : 0,
      POLICY: policyOk ? 1 : 0,
      EVIDENCE: evidenceOk ? 1 : 0,
      SAFETY: safetyOk ? 1 : 0,
    };
    const allowProduct = (
      factors.IDENTITY * factors.AUTHORITY * factors.POLICY * factors.EVIDENCE * factors.SAFETY
    ) as 0 | 1;
    const allow = allowProduct === 1;
    const failedFactor: PolicyFactorName | undefined = !identityOk
      ? "IDENTITY"
      : !authorityOk
        ? "AUTHORITY"
        : !policyOk
          ? "POLICY"
          : !evidenceOk
            ? "EVIDENCE"
            : !safetyOk
              ? "SAFETY"
              : undefined;

    const reasons: string[] = [];
    if (!identityOk) reasons.push("IDENTITY_NOT_VERIFIED");
    if (!authorityOk) reasons.push("AUTHORITY_NOT_GRANTED");
    if (!policyOk) reasons.push("POLICY_NOT_COMPLIANT");
    if (!evidenceOk) reasons.push("EVIDENCE_NOT_VALIDATED");
    if (!safetyOk) {
      if (input.safetyPassed !== true) reasons.push("SAFETY_NOT_PASSED");
      if (!heartbeatOk) reasons.push("HEARTBEAT_STALE_OR_INVALID");
      if (!driftOk) reasons.push("DRIFT_THRESHOLD_EXCEEDED");
    }

    return {
      allow,
      allowProduct,
      equation: `ALLOW = ${factors.IDENTITY} × ${factors.AUTHORITY} × ${factors.POLICY} × ${factors.EVIDENCE} × ${factors.SAFETY} = ${allowProduct}`,
      factors,
      failedFactor,
      reasons,
    };
  }
}
