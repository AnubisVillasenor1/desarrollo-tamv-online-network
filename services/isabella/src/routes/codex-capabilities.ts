/**
 * HTTP read surface for the reconciled TAMV Codex capability catalog.
 * state: draft | engine-generated.
 * A catalog entry is architectural evidence, not authority or proof of production readiness.
 */
import type { Application, Request, Response } from 'express';
import type { FixedWindowRateLimiter } from '../security/rate-limit';
import { createKnowledgeEntry, runIkesPipeline } from '../memory/knowledge-entry';
import { codexCapabilityBuildEvidence } from '../cognition/codex-capability-evidence';
import {
  codexCapabilityById,
  listCodexCapabilities,
  type CodexCapabilityStatus,
} from '../cognition/codex-capability-catalog';

const STATUSES: readonly CodexCapabilityStatus[] = [
  'code-present',
  'partial',
  'provider-dependent',
  'design-only',
];
const DISCLOSURE =
  'CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE ≠ LEARNING ≠ PRODUCTION';

export interface CodexCapabilityRouteDeps {
  readonly app: Application;
  readonly enforceRateLimit: (
    req: Request,
    res: Response,
    limiter: FixedWindowRateLimiter,
    bucket: string
  ) => boolean;
  readonly rateLimiter: FixedWindowRateLimiter;
  readonly authorizeAdmin: (req: Request, res: Response) => boolean;
}

function summary() {
  const capabilities = listCodexCapabilities();
  const byStatus: Record<CodexCapabilityStatus, number> = {
    'code-present': 0,
    partial: 0,
    'provider-dependent': 0,
    'design-only': 0,
  };
  for (const capability of capabilities) byStatus[capability.status] += 1;
  return {
    total: capabilities.length,
    byStatus,
    byFederation: Object.fromEntries(
      [...new Set(capabilities.map((capability) => capability.masterFederation))].map(
        (federation) => [
          federation,
          capabilities.filter((capability) => capability.masterFederation === federation).length,
        ]
      )
    ),
  };
}

function capabilityView(capability: NonNullable<ReturnType<typeof codexCapabilityById>>) {
  return {
    ...capability,
    buildEvidence: codexCapabilityBuildEvidence(capability.id),
  };
}

export function registerCodexCapabilityRoutes(deps: CodexCapabilityRouteDeps): void {
  deps.app.get('/api/v1/codex/capabilities', (req, res) => {
    if (!deps.enforceRateLimit(req, res, deps.rateLimiter, 'codex-capabilities')) return;
    if (!deps.authorizeAdmin(req, res)) return;

    const requestedStatus = req.query.status;
    if (
      requestedStatus !== undefined &&
      (typeof requestedStatus !== 'string' ||
        !STATUSES.includes(requestedStatus as CodexCapabilityStatus))
    ) {
      res.status(400).json({ success: false, error: 'CAPABILITY_STATUS_INVALID' });
      return;
    }

    const capabilities = listCodexCapabilities().filter(
      (capability) => requestedStatus === undefined || capability.status === requestedStatus
    ).map(capabilityView);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      version: '1.0.0',
      disclosure: DISCLOSURE,
      summary: summary(),
      count: capabilities.length,
      capabilities,
    });
  });

  deps.app.get('/api/v1/codex/capabilities/:id', (req, res) => {
    if (!deps.enforceRateLimit(req, res, deps.rateLimiter, 'codex-capabilities')) return;
    if (!deps.authorizeAdmin(req, res)) return;

    const id = req.params.id ?? '';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      res.status(400).json({ success: false, error: 'CAPABILITY_ID_INVALID' });
      return;
    }
    const capability = codexCapabilityById(id);
    if (!capability) {
      res.status(404).json({ success: false, error: 'CAPABILITY_NOT_FOUND' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, disclosure: DISCLOSURE, capability: capabilityView(capability) });
  });

  deps.app.get('/api/v1/codex/capabilities/:id/knowledge-preview', (req, res) => {
    if (!deps.enforceRateLimit(req, res, deps.rateLimiter, 'codex-capabilities')) return;
    if (!deps.authorizeAdmin(req, res)) return;

    const id = req.params.id ?? '';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
      res.status(400).json({ success: false, error: 'CAPABILITY_ID_INVALID' });
      return;
    }
    const capability = codexCapabilityById(id);
    if (!capability) {
      res.status(404).json({ success: false, error: 'CAPABILITY_NOT_FOUND' });
      return;
    }

    // This is a non-persisting IKES release-readiness preview. Declared source
    // paths are candidates only; they do not count as evidence ids or approval.
    const entry = createKnowledgeEntry({
      entityId: `codex-capability:${capability.id}`,
      provenanceId: 'tamv-codex-capability-catalog',
      claimIds: [`codex-capability:${capability.id}:status`],
      sourceIds: ['tamv-codex-capability-catalog'],
      evidenceIds: [],
      epistemicStatus: 'E0_UNVERIFIED',
    });
    const pipeline = runIkesPipeline({
      entry,
      sanitizationAdmitted: false,
      policyGateGranted: false,
      auditIds: [],
      indexed: false,
    });
    const evaluation = {
      ...pipeline,
      stages: pipeline.stages.map((stage) =>
        stage.stage === 'sanitization' ? { ...stage, detail: 'not_evaluated_preview' } : stage
      ),
    };
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      disclosure: DISCLOSURE,
      capability: {
        id: capability.id,
        status: capability.status,
        sourcePaths: capability.sourcePaths,
        apiSurfaces: capability.apiSurfaces,
        buildEvidence: codexCapabilityBuildEvidence(capability.id),
      },
      previewOnly: true,
      evaluation,
      note: 'No se escribió memoria ni se liberó la afirmación; sourcePaths son referencias candidatas, no evidencia validada.',
    });
  });
}
