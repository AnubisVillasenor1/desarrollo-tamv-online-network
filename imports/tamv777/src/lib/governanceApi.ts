import type { LiveKernelState } from './runtimeApi';

export type AutonomyLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
export type SkillId =
  | 'SK-CONTENT'
  | 'SK-RISK'
  | 'SK-AUDIT'
  | 'SK-SEC'
  | 'SK-HUMAN'
  | 'SK-DATA'
  | 'SK-INCIDENT'
  | 'SK-POLICY'
  | 'SK-LEARN';

export interface GovernSpecContract {
  id: SkillId;
  version: string;
  title: string;
  federationId: string;
  fusedSkillsCount: number;
  owner: string;
  intent: string;
  nonGoals: string[];
  allowedSources: string[];
  forbiddenInputs: string[];
  allowedTools: string[];
  networkPolicy: 'deny_external' | 'allow_verified_only';
  maxAutonomyWithoutGate: AutonomyLevel;
  requiredEvidence: string[];
  explainabilityMin: number;
  biasMax: number;
  handoffSuccess: string;
  handoffViolation: string;
  contractHash: string;
  maturity: 'OPERATIONAL_LOCAL' | 'CONTRACT_WIRED' | 'SPECIFIED';
}

export interface PolicyRule {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
  conditionType:
    | 'deny_raw_pii'
    | 'deny_voice_no_consent'
    | 'deny_dark_patterns'
    | 'require_human_high_risk'
    | 'require_kill_switch_l4'
    | 'deny_low_explainability'
    | 'deny_high_bias'
    | 'custom_keyword_block';
  threshold?: number;
  keyword?: string;
}

export interface CompiledPolicy {
  policyId: string;
  version: string;
  compiledAt: string;
  rules: PolicyRule[];
  policyHash: string;
  activeRuleCount: number;
}

export interface GovernanceTuple {
  index: number;
  decisionId: string;
  skillId: SkillId;
  autonomyLevel: AutonomyLevel;
  riskScore: number;
  biasFlag: boolean;
  explainabilityScore: number;
  status: 'ALLOWED' | 'PENDING_HUMAN' | 'DENIED';
  violations: string[];
  contractHash: string;
  policyHash: string;
  dct: {
    dctId: string;
    issuer: string;
    actorId: string;
    skillId: SkillId;
    allowedTools: string[];
    autonomyCap: AutonomyLevel;
    issuedAt: string;
    expiresAt: string;
    signatureEd25519B64: string;
  };
  evidence: {
    actionSummary: string;
    requestedTool: string;
    ppp: { provenance: string; place: string; purpose: string };
    coherenceScore: number;
    reputationScalar: number;
    captureLatencyUs: number;
    disclosureCommitmentSha256: string;
    payloadHashSha256: string;
    prevHash: string;
    tupleHash: string;
    signatureEd25519B64: string;
  };
  humanDeltaChain: {
    terminalNode: 'autonomous' | 'human_resolved' | 'blocked_pending_human';
    resolved: boolean;
    requiredLevel: AutonomyLevel;
    approverRole: string | null;
    approverId: string | null;
    rationale: string | null;
    approvalSignatureEd25519B64: string | null;
    resolvedAt: string | null;
  };
  timestamp: string;
}

export interface EoctEvent {
  index: number;
  eoctId: string;
  federationId: string;
  eventType: string;
  actorDid: string;
  summary: string;
  timestamp: string;
  prevHash: string;
  hash: string;
  signatureEd25519B64: string;
}

export interface CreatorPassport {
  did: string;
  holderName: string;
  alias: string;
  territory: string;
  issuedAt: string;
  revoked: boolean;
  revokedAt: string | null;
  consents: {
    voiceGeneration: boolean;
    aiTraining: boolean;
    commercialDistribution: boolean;
    publicProvenance: boolean;
  };
  reputationScore: number;
  credentialHashSha256: string;
  signatureEd25519B64: string;
}

export interface FairSplitEntry {
  id: string;
  projectTitle: string;
  totalMxn: number;
  creatorPct: number;
  infraPct: number;
  creatorAmountMxn: number;
  infraAmountMxn: number;
  creatorDid: string;
  note: string;
  createdAt: string;
  eoctId: string;
  receiptHashSha256: string;
  msrEntryId?: string | null;
  msrReference?: string | null;
}

export interface SignedReleaseManifest {
  releaseId: string;
  version: string;
  status: string;
  issuedAt: string;
  publicKeyFingerprintSha256: string;
  policyHash: string;
  contractsCount: number;
  manifestHashSha256: string;
  signatureEd25519B64: string;
  note: string;
}

export interface GovernanceSnapshot {
  publicKeyFingerprintSha256: string;
  contracts: GovernSpecContract[];
  policy: CompiledPolicy;
  tuples: GovernanceTuple[];
  totalTuples: number;
  pendingHumanGates: number;
  vaultIntegrity: { valid: boolean; checked: number; brokenAt: number | null; reason: string };
  eoct: EoctEvent[];
  totalEoct: number;
  passports: CreatorPassport[];
  fairsplit: FairSplitEntry[];
  fairsplitTotals: { totalDistributedMxn: number; totalCreatorMxn: number; retentionPct: number };
  signedRelease: SignedReleaseManifest | null;
  reputationBySkill: Record<string, number>;
  identityAudit: {
    canonicalOrcid: string;
    flaggedDiscrepancy: string;
    declaredIsni: string;
    isniStatus: string;
    aliases: { name: string; role: string }[];
    maturityLevelCurrent: string;
  };
}

export interface Audit8StepsResult {
  ok: boolean;
  decisionId?: string;
  allPassed?: boolean;
  steps?: { step: number; label: string; pass: boolean; detail: string }[];
  error?: string;
}

export interface LivePortalCheck {
  name: string;
  url: string;
  category: 'oficial' | 'producto' | 'archivo' | 'territorio';
  status: number | null;
  ok: boolean;
  latencyMs: number;
  note: string;
}

export interface LiveResearchSnapshot {
  fetchedAt: string;
  fromCache: boolean;
  orcid: {
    canonicalId: string;
    canonicalStatus: number | null;
    canonicalName: string | null;
    worksCount: number;
    loopId: string | null;
    isniDeclared: string;
    researcherUrls: { name: string; url: string }[];
    recentWorks: { title: string; type: string; year: string; doi: string | null }[];
    discrepancyId: string;
    discrepancyStatus: number | null;
    discrepancyVerdict: string;
  };
  github: {
    osoPanda1: { publicRepos: number; blog: string | null; status: number | null };
    anubisVillasenor1: { publicRepos: number; blog: string | null; bio: string | null; status: number | null };
    totalPublicRepos: number;
    featuredRepos: {
      owner: 'OsoPanda1' | 'AnubisVillasenor1';
      name: string;
      htmlUrl: string;
      homepage: string | null;
      language: string | null;
      updatedAt: string;
      description: string;
    }[];
  };
  zenodo: {
    status: number | null;
    records: { doi: string; title: string; publicationDate: string; url: string }[];
  };
  portals: LivePortalCheck[];
  realIntegrationNotes: string[];
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

export const governanceApi = {
  getState: () => req<GovernanceSnapshot>('/api/gov/v1/state'),
  evaluate: async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/gov/v1/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      tuple: GovernanceTuple;
      eoct: EoctEvent;
      gov: GovernanceSnapshot;
      state: LiveKernelState;
      error?: string;
    };
    if (!res.ok && res.status !== 403) {
      throw new Error(data.error || `Error ${res.status}`);
    }
    return { ...data, httpStatus: res.status };
  },
  resolveGate: (payload: { decisionId: string; approve: boolean; approverId: string; approverRole: string; rationale: string }) =>
    req<{ ok: boolean; gov: GovernanceSnapshot; state: LiveKernelState; error?: string }>(
      '/api/gov/v1/gate/resolve',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  updatePolicy: (rules: PolicyRule[]) =>
    req<{ policy: CompiledPolicy; gov: GovernanceSnapshot; state: LiveKernelState }>(
      '/api/gov/v1/policy',
      { method: 'POST', body: JSON.stringify({ rules }) }
    ),
  auditDecision: (decisionId: string) =>
    req<Audit8StepsResult & { gov?: GovernanceSnapshot; state?: LiveKernelState }>(
      `/api/gov/v1/audit/${encodeURIComponent(decisionId)}`,
      { method: 'POST' }
    ),
  tamperVault: () =>
    req<{ tampered: boolean; gov: GovernanceSnapshot; state: LiveKernelState }>(
      '/api/gov/v1/vault/tamper',
      { method: 'POST' }
    ),
  resetVault: () =>
    req<{ ok: boolean; gov: GovernanceSnapshot; state: LiveKernelState }>(
      '/api/gov/v1/vault/reset',
      { method: 'POST' }
    ),
  issuePassport: (payload: { holderName: string; alias: string; territory: string }) =>
    req<{ passport: CreatorPassport; gov: GovernanceSnapshot; state: LiveKernelState }>(
      '/api/gov/v1/passport/issue',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  updatePassportConsent: (did: string, patch: Partial<CreatorPassport['consents']> & { revoked?: boolean }) =>
    req<{ ok: boolean; passport: CreatorPassport; gov: GovernanceSnapshot; state: LiveKernelState }>(
      `/api/gov/v1/passport/${encodeURIComponent(did)}/consent`,
      { method: 'POST', body: JSON.stringify(patch) }
    ),
  recordFairSplit: (payload: { projectTitle: string; totalMxn: number; creatorPct: number; creatorDid: string; note: string }) =>
    req<{ entry: FairSplitEntry; msrEntry?: { entryId: string; reference: string } | null; gov: GovernanceSnapshot; state: LiveKernelState }>(
      '/api/gov/v1/fairsplit',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  signRelease: () =>
    req<{ manifest: SignedReleaseManifest; gov: GovernanceSnapshot; state: LiveKernelState }>(
      '/api/gov/v1/release/sign',
      { method: 'POST' }
    ),
  getLiveResearch: (refresh = false) =>
    req<LiveResearchSnapshot>(`/api/gov/v1/research/live${refresh ? '?refresh=1' : ''}`),
  exportUrl: () => '/api/gov/v1/export',
};
