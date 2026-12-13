/**
 * Heptafederated Meta-Orchestrator.
 *
 * A deterministic coordination and preflight layer over the seven master
 * federations. It evaluates already-collected federation assessments; it does
 * not call models, authenticate attestations, issue credentials, or execute
 * tools. Effectful execution must still pass through the existing governance
 * and capability gates.
 */
export const MASTER_FEDERATIONS = [
  'COGNITIVE',
  'GOVERNANCE',
  'SECURITY',
  'MEMORY',
  'OPERATIONAL',
  'INFRASTRUCTURAL',
  'STRATEGIC',
] as const;

export type MasterFederation = (typeof MASTER_FEDERATIONS)[number];
export type FederationVote = 'APPROVE' | 'ABSTAIN' | 'REJECT';
export type FederationHealth = 'READY' | 'DEGRADED' | 'UNAVAILABLE';

/** Capability map for discovery and routing; entries describe scope, not deployment status. */
export const MASTER_FEDERATION_DOMAINS: Readonly<Record<MasterFederation, readonly string[]>> =
  Object.freeze({
    COGNITIVE: ['reasoning', 'planning', 'learning', 'inference'],
    GOVERNANCE: ['constitutional-policy', 'compliance', 'audit', 'delegation'],
    SECURITY: ['zero-trust', 'identity-verification', 'cryptography', 'OPSEC'],
    MEMORY: ['immediate', 'contextual', 'semantic', 'episodic', 'institutional', 'strategic'],
    OPERATIONAL: ['tools', 'plugins', 'workflows', 'interoperability', 'compute-budget'],
    INFRASTRUCTURAL: ['cloud', 'edge', 'devices', 'continuity', 'disaster-recovery'],
    STRATEGIC: ['impact-risk-cost-benefit', 'resilience', 'self-evaluation', 'roadmaps'],
  });

export interface FederationAssessment {
  readonly federation: MasterFederation;
  /** Must be set only after the caller has verified the source and signature. */
  readonly sourceVerified: boolean;
  readonly health: FederationHealth;
  readonly vote: FederationVote;
  readonly riskScore: number;
  readonly assessedAt: string;
  readonly evidenceRefs: readonly string[];
  readonly reasons: readonly string[];
}

export interface OperationPreflight {
  readonly operationId: string;
  readonly actorId: string;
  readonly action: string;
  readonly resource: string;
  readonly policyAllowed: boolean;
  readonly identityVerified: boolean;
  readonly zeroTrustVerified: boolean;
  readonly impactScore: number;
  readonly riskScore: number;
  readonly expectedBenefit: number;
  readonly estimatedCost: number;
  readonly costLimit: number;
}

export type OrchestrationDecision = 'ALLOW' | 'REVIEW' | 'DENY';

export interface OrchestrationResult {
  readonly operationId: string;
  readonly decision: OrchestrationDecision;
  readonly reasons: readonly string[];
  readonly consensus: {
    readonly approvals: number;
    readonly abstentions: number;
    readonly rejections: number;
    readonly quorum: number;
    readonly received: number;
  };
  readonly impactScore: number;
  readonly aggregateRisk: number | null;
  readonly assessments: readonly FederationAssessment[];
  /** False by design: the result is a preflight recommendation, not execution. */
  readonly executed: false;
}

const QUORUM = 5;
const REQUIRED_APPROVALS: readonly MasterFederation[] = ['GOVERNANCE', 'SECURITY'];
const MAX_ASSESSMENT_AGE_MS = 5 * 60_000;

function boundedScore(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`META_ORCHESTRATOR: ${name} must be within 0..1`);
  }
}

function assertOperation(input: OperationPreflight): void {
  for (const [name, value] of Object.entries({
    operationId: input.operationId,
    actorId: input.actorId,
    action: input.action,
    resource: input.resource,
  })) {
    if (typeof value !== 'string' || value.trim().length === 0 || value.length > 1024) {
      throw new TypeError(`META_ORCHESTRATOR: ${name} is required and must be <= 1024 chars`);
    }
  }
  for (const [name, value] of Object.entries({
    policyAllowed: input.policyAllowed,
    identityVerified: input.identityVerified,
    zeroTrustVerified: input.zeroTrustVerified,
  })) {
    if (typeof value !== 'boolean') throw new TypeError(`META_ORCHESTRATOR: ${name} must be boolean`);
  }
  boundedScore('impactScore', input.impactScore);
  boundedScore('riskScore', input.riskScore);
  if (
    !Number.isFinite(input.expectedBenefit) ||
    !Number.isFinite(input.estimatedCost) ||
    !Number.isFinite(input.costLimit) ||
    input.expectedBenefit < 0 ||
    input.estimatedCost < 0 ||
    input.costLimit < 0
  ) {
    throw new RangeError('META_ORCHESTRATOR: benefit and cost values must be finite and non-negative');
  }
}

/**
 * Evaluate quorum, freshness, required-domain approvals, governance gates,
 * risk and cost before an operation is handed to an authorized executor.
 * Missing, stale, duplicate, or unverified federation data cannot produce an
 * ALLOW decision.
 */
export function evaluateFederatedOperation(
  input: OperationPreflight,
  assessments: readonly FederationAssessment[],
  now: number = Date.now()
): OrchestrationResult {
  assertOperation(input);
  if (!Number.isFinite(now)) throw new RangeError('META_ORCHESTRATOR: now must be finite');

  const reasons: string[] = [];
  const seen = new Set<MasterFederation>();
  const accepted: FederationAssessment[] = [];
  let approvals = 0;
  let abstentions = 0;
  let rejections = 0;

  for (const assessment of assessments) {
    if (!MASTER_FEDERATIONS.includes(assessment.federation)) {
      reasons.push('UNKNOWN_FEDERATION');
      continue;
    }
    if (seen.has(assessment.federation)) {
      reasons.push(`DUPLICATE_ASSESSMENT:${assessment.federation}`);
      continue;
    }
    seen.add(assessment.federation);
    const assessedAt = Date.parse(assessment.assessedAt);
    if (!assessment.sourceVerified) reasons.push(`UNVERIFIED_SOURCE:${assessment.federation}`);
    if (!Number.isFinite(assessedAt) || now - assessedAt < 0 || now - assessedAt > MAX_ASSESSMENT_AGE_MS) {
      reasons.push(`STALE_ASSESSMENT:${assessment.federation}`);
    }
    try {
      boundedScore(`assessment.${assessment.federation}.riskScore`, assessment.riskScore);
    } catch {
      reasons.push(`INVALID_RISK_SCORE:${assessment.federation}`);
    }
    if (assessment.health !== 'READY') reasons.push(`FEDERATION_NOT_READY:${assessment.federation}`);
    if (assessment.vote === 'APPROVE') approvals += 1;
    else if (assessment.vote === 'REJECT') rejections += 1;
    else if (assessment.vote === 'ABSTAIN') abstentions += 1;
    else reasons.push(`INVALID_VOTE:${assessment.federation}`);
    accepted.push(assessment);
  }

  if (!input.policyAllowed) reasons.push('POLICY_DENIED');
  if (!input.identityVerified) reasons.push('IDENTITY_UNVERIFIED');
  if (!input.zeroTrustVerified) reasons.push('ZERO_TRUST_CHECK_FAILED');
  if (input.estimatedCost > input.costLimit) reasons.push('COST_LIMIT_EXCEEDED');
  if (input.expectedBenefit < input.estimatedCost) reasons.push('COST_EXCEEDS_EXPECTED_BENEFIT');
  if (accepted.length < QUORUM) reasons.push('QUORUM_NOT_MET');
  if (approvals < QUORUM) reasons.push('APPROVAL_QUORUM_NOT_MET');
  if (rejections > 0) reasons.push('FEDERATION_REJECTED');
  for (const federation of REQUIRED_APPROVALS) {
    if (!accepted.some((item) => item.federation === federation && item.vote === 'APPROVE')) {
      reasons.push(`REQUIRED_APPROVAL_MISSING:${federation}`);
    }
  }

  const validRiskValues = accepted
    .filter((item) => Number.isFinite(item.riskScore) && item.riskScore >= 0 && item.riskScore <= 1)
    .map((item) => item.riskScore);
  const aggregateRisk = validRiskValues.length ? Math.max(input.riskScore, ...validRiskValues) : null;
  if (input.impactScore >= 0.8) reasons.push('HIGH_IMPACT_REQUIRES_HUMAN_REVIEW');
  if (aggregateRisk === null) reasons.push('RISK_EVIDENCE_MISSING');
  else if (aggregateRisk >= 0.8) reasons.push('HIGH_RISK_REQUIRES_HUMAN_REVIEW');

  const hardDenials = new Set([
    'POLICY_DENIED',
    'IDENTITY_UNVERIFIED',
    'ZERO_TRUST_CHECK_FAILED',
    'COST_LIMIT_EXCEEDED',
    'COST_EXCEEDS_EXPECTED_BENEFIT',
    'FEDERATION_REJECTED',
  ]);
  const decision: OrchestrationDecision = reasons.some((reason) => hardDenials.has(reason))
    ? 'DENY'
    : reasons.length > 0
      ? 'REVIEW'
      : 'ALLOW';

  return Object.freeze({
    operationId: input.operationId,
    decision,
    reasons: Object.freeze([...new Set(reasons)]),
    consensus: Object.freeze({
      approvals,
      abstentions,
      rejections,
      quorum: QUORUM,
      received: accepted.length,
    }),
    impactScore: input.impactScore,
    aggregateRisk,
    assessments: Object.freeze([...accepted]),
    executed: false,
  });
}
