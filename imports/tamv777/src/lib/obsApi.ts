export type ObsDecision = 'ALLOW' | 'DENY' | 'NOT_EVALUATED';

export interface ObsEvent {
  eventId: string;
  schema: 'tamv.obs.v2';
  timestamp: string;
  federation: string;
  service: string;
  operation: string;
  method?: string;
  statusCode?: number;
  latencyMs: number;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  payloadRedacted: Record<string, unknown>;
  governance: {
    decision: ObsDecision;
    authorizationVerified: boolean;
    policyRef: string | null;
  };
  integrity: {
    sha256: string;
    keyFingerprintSha256: string;
    signatureEd25519Base64: string;
  };
}

export interface SloStatus {
  id: string;
  name: string;
  targetLabel: string;
  currentValue: number;
  targetValue: number;
  unit: '%' | 'ms';
  passing: boolean;
  note: string;
}

export interface GenesisAgentEntry {
  agentId: string;
  name: string;
  role: string;
  layer: string;
  defaults: {
    execution: 'deny' | 'allow';
    external_network: 'deny' | 'allow';
    filesystem_write: 'deny' | 'allow';
    production_deployment: 'deny' | 'allow';
    credential_access: 'deny' | 'allow';
  };
  overrides: Array<{
    capability: keyof GenesisAgentEntry['defaults'];
    effect: 'allow' | 'deny';
    source: string;
    justification: string;
  }>;
}

export interface PolicyConflictReport {
  hasConflicts: boolean;
  failClosedAction: 'DENY_CONFLICTING_CAPABILITY';
  conflicts: Array<{
    agentId: string;
    capability: string;
    sources: string[];
    resolution: 'DENY_FAIL_CLOSED';
    reason: string;
  }>;
}

export interface PqcReadinessEntry {
  standard: string;
  algorithm: string;
  category: string;
  operationalStatus: 'active_local' | 'specified_planned';
  notes: string;
}

export interface ObsSnapshot {
  schema: 'tamv.obs-store.v2';
  observabilityNotAuthorizationRule: true;
  totalEvents: number;
  notEvaluatedCount: number;
  allowCount: number;
  denyCount: number;
  errorCount: number;
  redMetrics: {
    ratePerMinute: number;
    errorRatioPct: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
  };
  slos: SloStatus[];
  activeAlerts: Array<{
    alertId: string;
    severity: 'WARN' | 'CRITICAL';
    title: string;
    detail: string;
    targetEmailEnvRef: string;
    targetEmailConfigured: string;
    triggeredAt: string;
  }>;
  recentEvents: ObsEvent[];
  genesis: {
    version: '4.0';
    hierarchy: Array<{ level: string; artifact: string; authority: string; description: string }>;
    agents: GenesisAgentEntry[];
    conflictReport: PolicyConflictReport;
  };
  pqcReadiness: PqcReadinessEntry[];
  academicCaseStudy: {
    frameworks: string[];
    licensingCaveat: string;
    repoForkNote: string;
    rdmPilotWorkflow: string[];
    longitudinalDimensions: string[];
    reconciliationTable: Array<{
      dimension: string;
      reportedValue: string;
      verifiedLocalValue: string;
      status: 'aligned' | 'discrepancy' | 'pending_external';
      note: string;
    }>;
  };
  zoneBridge: Array<{ zone: string; label: string; policy: string; examples: string }>;
  artifacts: Array<{ path: string; role: string; securityNote: string }>;
}

export interface OmegaDiagnostics {
  policyVersion: string;
  defaultDenyExternal: true;
  maxConcurrency: number;
  activeRequests: number;
  inFlightCoalescedKeys: number;
  cacheEntries: number;
  cacheHits: number;
  cacheMisses: number;
  cacheSkippedNoIdentity: number;
  adapters: Array<{
    id: string;
    label: string;
    isExternal: boolean;
    breaker: {
      status: 'closed' | 'open' | 'half-open';
      consecutiveFailures: number;
      lastErrorCode: string | null;
      lastStateChangeIso: string;
    };
  }>;
  recentAttempts: Array<{
    adapterId: string;
    isExternal: boolean;
    outcome: string;
    errorCode?: string;
    latencyMs: number;
    timestamp: string;
  }>;
  byteLevelDesignNotes: {
    phases: Array<{ phase: number; name: string; gate: string }>;
  };
}

export interface OmegaGenerateResponse {
  requestId: string;
  text: string;
  sourceAdapterId: string;
  sourceLabel: string;
  isFallback: boolean;
  isExternalProvider: boolean;
  proprietaryModelClaim: false;
  cached: boolean;
  coalesced: boolean;
  cacheKeyPrefix: string | null;
  byteCountUtf8: number;
  attempts: Array<{
    adapterId: string;
    isExternal: boolean;
    outcome: string;
    errorCode?: string;
    latencyMs: number;
    timestamp: string;
  }>;
  policyApplied: string;
  untrustedDataIsolated: boolean;
  disclaimer: string;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `Error HTTP ${res.status}`);
  }
  return data as T;
}

export const obsApi = {
  getObsState: () => reqJson<ObsSnapshot>('/api/obs/v1/state'),
  getOmegaState: () => reqJson<OmegaDiagnostics>('/api/omega/v1/state'),
  generateOmega: (payload: {
    prompt: string;
    tenantId?: string;
    sessionId?: string;
    allowExternal: boolean;
    retrievedDocs?: string[];
  }) =>
    reqJson<{ response: OmegaGenerateResponse; diagnostics: OmegaDiagnostics }>(
      '/api/omega/v1/generate',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  ingestTestEvent: (payload: {
    service: string;
    operation: string;
    latencyMs: number;
    payload?: Record<string, unknown>;
  }) =>
    reqJson<{ event: ObsEvent; obs: ObsSnapshot }>('/api/obs/v1/ingest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyEvent: (event: ObsEvent) =>
    reqJson<{ valid: boolean; sha256Match: boolean; signatureValid: boolean }>('/api/obs/v1/verify', {
      method: 'POST',
      body: JSON.stringify({ event }),
    }),
  checkConflicts: (agents: GenesisAgentEntry[]) =>
    reqJson<{ report: PolicyConflictReport }>('/api/obs/v1/genesis/conflicts', {
      method: 'POST',
      body: JSON.stringify({ agents }),
    }),
};
