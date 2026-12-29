export type GapStatus =
  | 'IMPLEMENTADO'
  | 'PARCIAL'
  | 'PENDIENTE'
  | 'FORK_EXTERNO'
  | 'EXCLUIDO_SEGURIDAD';

export type EpistemicDimension =
  | 'methodological_rigor'
  | 'reproducibility'
  | 'citation_integrity'
  | 'peer_review_status'
  | 'data_transparency'
  | 'ai_provenance'
  | 'longevity_potential'
  | 'epistemological_novelty';

export type QualityTier = 'platinum' | 'gold' | 'silver' | 'bronze' | 'unrated';

export type ClaimDomain =
  | 'academic'
  | 'territorial'
  | 'legal'
  | 'medical'
  | 'financial'
  | 'technical'
  | 'community';

export interface RepoGapEntry {
  name: string;
  url: string;
  language: string;
  sizeKb: number;
  pushedAt: string;
  fork: boolean;
  status: GapStatus;
  tamvModule: string;
  reason: string;
  description: string;
}

export interface EpistemicProfile {
  litleId: string;
  title: string;
  domain: string;
  dimensions: Record<EpistemicDimension, number>;
  compositeScore: number;
  tier: QualityTier;
  methodology: string;
  tags: string[];
  aiAssisted: boolean;
  hasEvidenceChain: boolean;
  hasCryptoSignature: boolean;
  evaluatedAt: string;
}

export interface ClaimEvaluation {
  claimId: string;
  assertion: string;
  domain: ClaimDomain;
  isHighRisk: boolean;
  source: string;
  sourceDoi: string | null;
  doiFormatValid: boolean;
  sourceOrcid: string | null;
  orcidFormatValid: boolean;
  evidenceLevel: 'insufficient' | 'contradicts' | 'unavailable' | 'needs-review';
  confidence: number;
  reasonCode: string;
  caveat: string;
  retrievalEqualsProof: false;
  evaluatedAt: string;
  expiresAt: string;
}

export interface KillSwitchStepRecord {
  step: number;
  code: string;
  action: string;
  automated: boolean;
  humanRequired: boolean;
  humanInstruction?: string;
  status: 'pending' | 'completed';
  timestamp: string | null;
  approvedBy: string | null;
  note: string | null;
}

export interface KillSwitchEventRecord {
  eventId: string;
  trigger: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  previousState: string;
  newState: string;
  steps: KillSwitchStepRecord[];
  activatedAt: string;
  resolvedAt: string | null;
  approvedBy: string | null;
}

export interface OsoPandaSnapshot {
  gapMatrix: {
    total: number;
    counts: Record<GapStatus, number>;
    entries: RepoGapEntry[];
  };
  epistemic: {
    weights: Record<EpistemicDimension, number>;
    labelsEs: Record<EpistemicDimension, string>;
    thresholds: Record<'platinum' | 'gold' | 'silver' | 'bronze', number>;
    aggregation: {
      totalWorks: number;
      averageCompositeScore: number;
      dimensionAverages: Record<EpistemicDimension, number>;
      tierCounts: Record<QualityTier, number>;
      topTags: Array<{ tag: string; count: number }>;
    };
    profiles: EpistemicProfile[];
  };
  claimRadar: {
    highRiskDomains: ClaimDomain[];
    claims: ClaimEvaluation[];
  };
  killSwitch: {
    state: string;
    rtoMinutes: number;
    rpoMinutes: number;
    activeEvent: KillSwitchEventRecord | null;
    history: KillSwitchEventRecord[];
  };
  securityHeadersReference: Record<string, string>;
  rateLimitActiveClients: number;
  sourceRepos: string[];
}

export interface RepoTreeItem {
  name: string;
  path: string;
  type: 'file' | 'dir' | 'symlink' | 'submodule';
  size: number;
  htmlUrl: string;
}

async function jsonReq<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export const osopandaApi = {
  getState: () => jsonReq<OsoPandaSnapshot>('/api/osopanda/v1/state'),
  evaluateEpistemic: (payload: {
    title: string;
    domain: string;
    dimensions: Record<EpistemicDimension, number>;
    methodology?: string;
    tags?: string[];
    aiAssisted?: boolean;
    hasEvidenceChain?: boolean;
    hasCryptoSignature?: boolean;
  }) => jsonReq<{ profile: EpistemicProfile; state: OsoPandaSnapshot }>('/api/osopanda/v1/epistemic/evaluate', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  evaluateClaim: (payload: {
    assertion: string;
    domain: ClaimDomain;
    source: string;
    sourceDoi?: string;
    sourceOrcid?: string;
    hasLocalEvidenceHash?: boolean;
    contradictingEvidenceFound?: boolean;
  }) => jsonReq<{ claim: ClaimEvaluation; state: OsoPandaSnapshot }>('/api/osopanda/v1/claims/evaluate', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  triggerKillSwitch: (trigger: string, severity: 'SEV-1' | 'SEV-2' | 'SEV-3') =>
    jsonReq<{ event: KillSwitchEventRecord; state: OsoPandaSnapshot }>('/api/osopanda/v1/kill-switch/trigger', {
      method: 'POST',
      body: JSON.stringify({ trigger, severity }),
    }),
  advanceKillSwitch: (eventId: string, approvedBy?: string, note?: string) =>
    jsonReq<{ completedStep: KillSwitchStepRecord; event: KillSwitchEventRecord; state: OsoPandaSnapshot }>(
      '/api/osopanda/v1/kill-switch/advance',
      {
        method: 'POST',
        body: JSON.stringify({ eventId, approvedBy, note }),
      }
    ),
  resetKillSwitch: () =>
    jsonReq<{ state: OsoPandaSnapshot }>('/api/osopanda/v1/kill-switch/reset', {
      method: 'POST',
    }),
  inspectRepoTree: (repo: string) =>
    jsonReq<{ repo: string; items: RepoTreeItem[]; rateLimitRemaining: number }>(
      `/api/osopanda/v1/repo-tree/${encodeURIComponent(repo)}`
    ),
};
