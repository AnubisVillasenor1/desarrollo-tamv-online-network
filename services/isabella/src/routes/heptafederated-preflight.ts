/**
 * Advisory HTTP adapter for the deterministic heptafederated preflight engine.
 * state: draft | engine-generated.
 * Caller reports are deliberately untrusted: this surface can never authorize or execute.
 */
import { randomUUID } from 'node:crypto';
import type { Application, Request, Response } from 'express';
import { z } from 'zod';
import type { BookPiEventInput } from '../bookpi/ledger';
import type { FixedWindowRateLimiter } from '../security/rate-limit';
import {
  evaluateFederatedOperation,
  MASTER_FEDERATIONS,
  type FederationAssessment,
  type OperationPreflight,
} from '../cognition/heptafederated-meta-orchestrator';

const operationSchema = z.object({
  operationId: z.string().trim().min(1).max(128),
  actorId: z.string().trim().min(1).max(256),
  action: z.string().trim().min(1).max(256),
  resource: z.string().trim().min(1).max(512),
  policyAllowed: z.boolean(),
  identityVerified: z.boolean(),
  zeroTrustVerified: z.boolean(),
  impactScore: z.number().min(0).max(1),
  riskScore: z.number().min(0).max(1),
  expectedBenefit: z.number().nonnegative(),
  estimatedCost: z.number().nonnegative(),
  costLimit: z.number().nonnegative(),
}).strict();

// The route has no attestation verifier. It accepts bounded reports but never
// accepts sourceVerified, evidenceRefs, or caller-supplied reason strings.
const assessmentSchema = z.object({
  federation: z.enum(MASTER_FEDERATIONS),
  health: z.enum(['READY', 'DEGRADED', 'UNAVAILABLE']),
  vote: z.enum(['APPROVE', 'ABSTAIN', 'REJECT']),
  riskScore: z.number().min(0).max(1),
  assessedAt: z.string().datetime({ offset: true }),
}).strict();

const requestSchema = z.object({
  operation: operationSchema,
  assessments: z.array(assessmentSchema).max(MASTER_FEDERATIONS.length),
}).strict().refine(
  ({ assessments }) => new Set(assessments.map(({ federation }) => federation)).size === assessments.length,
  { message: 'Each master federation may appear once', path: ['assessments'] }
);

export interface HeptafederatedPreflightDeps {
  readonly app: Application;
  readonly enforceRateLimit: (
    req: Request,
    res: Response,
    limiter: FixedWindowRateLimiter,
    bucket: string
  ) => boolean;
  readonly rateLimiter: FixedWindowRateLimiter;
  readonly authorizeAdmin: (req: Request, res: Response) => boolean;
  readonly appendAudit: (event: BookPiEventInput) => void;
}

export function registerHeptafederatedPreflightRoutes(deps: HeptafederatedPreflightDeps): void {
  deps.app.post('/api/v1/governance/heptafederated/preflight', (req, res) => {
    if (!deps.enforceRateLimit(req, res, deps.rateLimiter, 'heptafederated-preflight')) return;
    if (!deps.authorizeAdmin(req, res)) return;

    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: 'PREFLIGHT_REQUEST_INVALID',
        issues: parsed.error.issues.map(({ path, message }) => ({ path, message })),
      });
      return;
    }

    const operation: OperationPreflight = parsed.data.operation;
    const assessments: FederationAssessment[] = parsed.data.assessments.map((assessment) => ({
      ...assessment,
      sourceVerified: false,
      evidenceRefs: [],
      reasons: [],
    }));
    const result = evaluateFederatedOperation(operation, assessments);

    try {
      deps.appendAudit({
        id: `preflight-${randomUUID()}`,
        timestamp: new Date().toISOString(),
        type: 'HEPTAFEDERATED_OPERATION_PREFLIGHT',
        methodId: 'N.COLLECTIVE_INTELLIGENCE.E03_GOVERNANCE.heptafederated_preflight.v1.0.0.MEDIUM.OPERATIONAL',
        principal: 'system:heptafederated-preflight',
        riskTier: 'MEDIUM',
        status: result.decision,
      });
    } catch {
      res.status(503).json({ success: false, error: 'PREFLIGHT_AUDIT_UNAVAILABLE' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      result,
      scope: 'advisory-preflight',
      limitations: [
        'Caller-supplied federation reports are unverified and cannot produce ALLOW.',
        'The result does not authorize, approve, or execute the requested operation.',
        'A trusted federation attestation adapter is not configured on this route.',
      ],
    });
  });
}
