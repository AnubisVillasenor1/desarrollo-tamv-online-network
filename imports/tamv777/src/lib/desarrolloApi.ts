import type { LiveKernelState } from './runtimeApi';

export interface ClaimLedgerEntry {
  schemaVersion: 'tamv.claim-ledger.entry.v1';
  claimId: string;
  claim: string;
  language: string;
  status:
    | 'proposed'
    | 'specified'
    | 'implemented'
    | 'tested'
    | 'observed_in_production'
    | 'independently_evaluated'
    | 'rejected'
    | 'needs_review';
  sources: {
    sourceId: string;
    sourceType: string;
    locator: string;
    passage: string;
    relationship: string;
    verification: string;
  }[];
  contraryEvidence: {
    sourceId: string;
    locator: string;
    passage: string;
  }[];
  owner: string | null;
  createdAt: string;
  updatedAt: string;
  review: {
    reviewState: string;
    reviewedAt: string | null;
    method: string;
    limitations?: string[];
  };
  tags?: string[];
  integritySha256: string;
}

export interface MsrFiatEntry {
  index: number;
  entryId: string;
  currency: 'MXN' | 'USD' | 'EUR';
  description: string;
  reference: string;
  postings: { account: string; debit: number; credit: number }[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
  timestamp: string;
  prevHash: string;
  hash: string;
}

export interface MappedSkill {
  id: string;
  title: string;
  description: string;
  path: string;
  contractId: string;
  federationId: string;
}

export interface PatVerificationResult {
  version: string;
  generator: string;
  tolerance: number;
  ridge: { pass: boolean; maxAbsError: number; computedW: number[][]; referenceW: number[][] };
  procrustes: { pass: boolean; orthogonalityErrorFrob: number; fitResidualFrob: number };
  retrieval: { pass: boolean; maxAbsError: number; computedOrder: number[]; referenceOrder: number[]; orderMatch: boolean };
  allPassed: boolean;
  verifiedAt: string;
}

export interface QuarantineEvalResult {
  mode: string;
  author: string;
  filePath: string;
  verdict: 'ALLOW' | 'REVIEW_REQUIRED' | 'QUARANTINE';
  reasons: string[];
  sensitiveMatch: string | null;
  matchedPatterns: { id: string; severity: string }[];
  evaluatedAt: string;
}

export interface DesarrolloSnapshot {
  sourceRepo: string;
  license: string;
  citation: {
    cffVersion: string;
    title: string;
    author: string;
    orcid: string;
    repositoryCode: string;
    url: string;
  };
  functionalStatus: {
    reviewedAt: string;
    levels: Record<string, string>;
    functions: { area: string; name: string; level: string; evidence: string }[];
  };
  controlEvidence: {
    catalogDigest: string;
    executedAt: string;
    counts: Record<string, number>;
    byEnforcement: Record<string, number>;
    domains: { code: string; name: string; federation: string; controls: number; improvements: number; positivePassed: number }[];
  };
  productionReadiness: {
    generatedAt: string;
    ok: boolean;
    checks: { type: string; item: string; ok: boolean }[];
  };
  isrkPhase4: {
    total: number;
    pass: number;
    fail: number;
    results: { survivor: string; allow: string; denyGlobal: string; pass: boolean }[];
  };
  communityGroups: {
    noteEs: string;
    groups: {
      id: string;
      federationCode: string;
      nameEs: string;
      purposeEs: string;
      decisionAuthority: string;
      ratification: string;
      evidenceRefs: string[];
    }[];
  };
  communityModules: {
    noteEs: string;
    upstream: { repo: string; license: string; integration: string }[];
    modules: {
      id: string;
      nameEs: string;
      federationCodes: string[];
      state: string;
      testedAt?: string;
      evidence: string[];
      notIncludedEs: string[];
    }[];
  };
  isabellaCapabilities: {
    reviewedAt: string;
    semantics: string;
    federations: { id: string; name: string }[];
    relations: string[];
    capabilities: { id: string; name: string; federation: string; status: string; exists: string; gap: string; evidence: string[] }[];
  };
  hcuModel: {
    status: string;
    noteEs: string;
    domains: { id: string; federationCode: string; nameEs: string; descriptionEs: string }[];
    atoms: { id: string; domainId: string; nameEs: string; descriptionEs: string; influenceX: number; riskY: number; evidenceZ: number }[];
    hyperedges: { id: string; labelEs?: string; members?: string[]; weight?: number }[];
  };
  quarantinePolicySummary: {
    mode: string;
    allowedAuthors: string[];
    allowedBots: string[];
    knownAgents: string[];
    sensitivePathsCount: number;
    riskyPatternsCount: number;
  };
  skillsCount: number;
  skills: MappedSkill[];
  claims: ClaimLedgerEntry[];
  claimSchemaVersion: string;
  msrEntries: MsrFiatEntry[];
  msrTotalsByCurrency: Record<string, number>;
  msrIntegrity?: { valid: boolean; checked: number; brokenAt: number | null; reason: string };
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

export const desarrolloApi = {
  getState: () => req<DesarrolloSnapshot>('/api/desarrollo/v1/state'),
  addClaim: (payload: {
    claimId: string;
    claim: string;
    status: ClaimLedgerEntry['status'];
    sourceLocator: string;
    sourcePassage: string;
    contraryNote?: string;
    owner?: string;
    tags?: string[];
  }) =>
    req<{ ok: boolean; entry: ClaimLedgerEntry; hub: DesarrolloSnapshot; state: LiveKernelState }>(
      '/api/desarrollo/v1/claims',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  verifyPat: () =>
    req<{ result: PatVerificationResult; state: LiveKernelState }>(
      '/api/desarrollo/v1/pat/verify',
      { method: 'POST' }
    ),
  evaluateQuarantine: (payload: { author: string; filePath: string; snippet: string }) =>
    req<{ result: QuarantineEvalResult; state: LiveKernelState }>(
      '/api/desarrollo/v1/quarantine/evaluate',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  recordMsr: (payload: {
    currency: 'MXN' | 'USD' | 'EUR';
    description: string;
    reference: string;
    postings: { account: string; debit: number; credit: number }[];
  }) =>
    req<{ ok: boolean; entry: MsrFiatEntry; hub: DesarrolloSnapshot; state: LiveKernelState }>(
      '/api/desarrollo/v1/msr',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
};
