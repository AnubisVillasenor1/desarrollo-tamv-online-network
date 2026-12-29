import type { LiveKernelState } from './runtimeApi';

export type Maturity = 'IDENTIFIED' | 'PROPOSED' | 'VERIFIED' | 'VALIDATED';
export type HardwareProfile = 'CPU' | 'NVIDIA_CUDA' | 'AMD_ROCM' | 'APPLE_METAL' | 'WINDOWS';
export type IsolationLevel = 'OS_LIMITS' | 'SANDBOX' | 'MICROVM';
export type DualityMode = 'INDEPENDENT' | 'DUAL';
export type FederationId = 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
export type EmergencyPlan =
  | 'NORMAL'
  | 'PLAN_A_CPU_DEGRADED'
  | 'PLAN_B_CLOUD_FAILOVER'
  | 'PLAN_C_GOVERNANCE_FAILCLOSED'
  | 'PLAN_D_COMPROMISE_ISOLATION';
export type TslepModality = 'TEXT' | 'VISION' | 'AUDIO' | 'VIDEO' | 'SPATIAL' | 'MULTIMODAL';

export interface CapabilityReport {
  nodeId: string;
  os: 'linux' | 'windows' | 'macos';
  arch: string;
  profile: HardwareProfile;
  cpu: { model: string; cores: number; isa: string[]; numaNodes: number; loadAvg1m: number };
  memoryBytes: number;
  freeMemoryBytes: number;
  gpu: { vendor: string; memoryBytes: number; driver: string } | null;
  isolationAvailable: IsolationLevel[];
  issuedAt: string;
  signature: string;
}

export interface BackendDescriptor {
  id: string;
  name: string;
  profile: HardwareProfile;
  version: string;
  formats: string[];
  availableInHost: boolean;
  conformancePassed: boolean;
  latencyScore: number;
  memoryOverheadMb: number;
  computeCost: number;
  transferCost: number;
  maturity: Maturity;
  role: string;
}

export interface ModelManifest {
  modelId: string;
  name: string;
  version: string;
  origin: 'OWN' | 'FINE_TUNED' | 'THIRD_PARTY';
  license: string;
  hash: string;
  weightsFormat: string;
  minProfile: HardwareProfile;
  minMemoryBytes: number;
  approved: boolean;
  maturity: Maturity;
}

export interface SpecializedRuntime {
  id: string;
  federationId: FederationId;
  federationName: string;
  pole: 'A' | 'B';
  name: string;
  role: string;
  spiffeId: string;
  computeTarget: 'CPU' | 'CPU+GPU' | 'GPU';
  dualityMode: DualityMode;
  maxMemoryBytes: number;
  maxConcurrency: number;
  activeSlots: number;
  preferredModelId: string;
  isolation: IsolationLevel;
  maturity: Maturity;
  executionsCount: number;
}

export interface SignedF1PolicyDecision {
  decisionId: string;
  orgId: string;
  federationId: FederationId;
  runtimeId: string;
  modelId: string;
  action: string;
  issuedBy: 'F1-A:IdentityPolicy';
  issuedAt: string;
  expiresAt: string;
  signature: string;
}

export interface ActiveReservation {
  reservationId: string;
  traceId: string;
  orgId: string;
  federationId: FederationId;
  runtimeId: string;
  backendId: string;
  modelId: string;
  memoryReservedBytes: number;
  isolation: IsolationLevel;
  degraded: boolean;
  costScore: number;
  createdAt: string;
  evidenceId: string;
}

export interface AdmissionCandidateScore {
  backendId: string;
  phaseA: boolean;
  rejectReason?: string;
  L: number;
  M: number;
  C: number;
  T: number;
  J: number;
}

export interface AdmissionResult {
  admitted: boolean;
  httpStatus: number;
  reservationId?: string;
  backendId?: string;
  isolation?: IsolationLevel;
  degraded: boolean;
  costScore?: number;
  candidatesEvaluated: AdmissionCandidateScore[];
  reason: string;
  evidenceId: string;
}

export interface ConformanceTestResult {
  num: number;
  title: string;
  platforms: string;
  status: 'PASS' | 'FAIL' | 'PARTIAL_OS_SIM';
  detail: string;
  durationMs: number;
}

export interface SecondOpinionResult {
  traceId: string;
  question: string;
  f2aPrimary: { runtimeId: string; backend: string; verdict: string; confidence: number; rationale: string };
  f2bSecondary: { runtimeId: string; backend: string; verdict: string; confidence: number; rationale: string };
  agreement: boolean;
  f7ProvenanceCheck: { runtimeId: string; evidenceStatus: string; detail: string };
  f1GovernanceDecision: {
    runtimeId: string;
    outcome: string;
    grantsPermissionAutomatically: false;
    note: string;
  };
  executedAt: string;
}

export interface SecureLatentEnvelope {
  protocol: 'TSLEP/1';
  traceId: string;
  messageId: string;
  orgId: string;
  sourceRuntime: string;
  targetRuntime: string;
  federationId: string;
  modality: TslepModality;
  representation: {
    format: string;
    shape: number[];
    dtype: string;
    modelId: string;
    modelVersion: string;
  };
  security: {
    classification: 'PUBLIC' | 'INTERNAL' | 'RESTRICTED' | 'SOVEREIGN';
    policyVersion: string;
    encryptionProfile: 'AES-256-GCM+HKDF-SHA256';
    keyReference: string;
    keyEpoch: number;
    nonce: string;
    authTag: string;
  };
  integrity: { algorithm: 'SHA-256'; payloadHash: string };
  execution: { deadline: string; maxMemoryBytes: number; priority: number };
  encryptedPayloadB64: string;
}

export interface TslepHistoryItem {
  id: string;
  ts: string;
  direction: 'SEAL' | 'OPEN' | 'REJECT';
  sourceRuntime: string;
  targetRuntime: string;
  orgId: string;
  modality: TslepModality;
  keyEpoch: number;
  reason: string;
}

export interface HaalSnapshot {
  capabilities: CapabilityReport;
  emergencyPlan: EmergencyPlan;
  activeCloudNode: string;
  policyEpoch: number;
  runtimes: SpecializedRuntime[];
  backends: BackendDescriptor[];
  models: ModelManifest[];
  reservations: ActiveReservation[];
  lastConformance: { runAt: string; passed: number; total: number; results: ConformanceTestResult[] } | null;
  tslep: {
    keyEpoch: number;
    keyReference: string;
    seenNoncesCount: number;
    totalEvents: number;
    rules: { id: string; rule: string; enforced: boolean }[];
  };
  tslepHistory: TslepHistoryItem[];
  federationBudgets: Record<FederationId, number>;
}

export interface DecisionOutput {
  ok: boolean;
  mode: 'choice' | 'noul' | 'score';
  decision: string;
  score: number;
  abstained: boolean;
  normalizedCheckSum?: number;
  reason: string;
  deterministicHash: string;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw Object.assign(new Error((data as { error?: string }).error || `Error ${res.status}`), {
      status: res.status,
      data,
    });
  }
  return data;
}

export const hypercoreApi = {
  getState: () => reqJson<HaalSnapshot>('/api/haal/v1/state'),
  setRuntimeMode: (runtimeId: string, mode: DualityMode) =>
    reqJson<{ runtime: SpecializedRuntime; haal: HaalSnapshot; state: LiveKernelState }>(
      `/api/haal/v1/runtimes/${encodeURIComponent(runtimeId)}/mode`,
      { method: 'POST', body: JSON.stringify({ mode }) }
    ),
  issuePolicy: (payload: {
    orgId: string;
    federationId: FederationId;
    runtimeId: string;
    modelId: string;
    action: string;
  }) =>
    reqJson<{ policyToken: SignedF1PolicyDecision; state: LiveKernelState }>('/api/haal/v1/policy/issue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  admit: async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/haal/v1/admit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { result: AdmissionResult; haal: HaalSnapshot; state: LiveKernelState };
  },
  release: (reservationId: string) =>
    reqJson<{ released: boolean; haal: HaalSnapshot; state: LiveKernelState }>('/api/haal/v1/release', {
      method: 'POST',
      body: JSON.stringify({ reservationId }),
    }),
  evaluateDecision: async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/haal/v1/decision', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as DecisionOutput;
  },
  secondOpinion: (payload: { question: string; evidenceCount: number; simulateDisagreement: boolean }) =>
    reqJson<{ result: SecondOpinionResult; state: LiveKernelState }>('/api/haal/v1/second-opinion', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runConformance: () =>
    reqJson<{
      suite: { runAt: string; passed: number; total: number; results: ConformanceTestResult[] };
      haal: HaalSnapshot;
      state: LiveKernelState;
    }>('/api/haal/v1/conformance', { method: 'POST' }),
  activateEmergency: (plan: EmergencyPlan) =>
    reqJson<{
      outcome: { plan: EmergencyPlan; activeCloudNode: string; detail: string; rotatedEpoch?: number };
      haal: HaalSnapshot;
      state: LiveKernelState;
    }>('/api/haal/v1/emergency', { method: 'POST', body: JSON.stringify({ plan }) }),
  sealTslep: async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/tslep/v1/seal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as {
      ok: boolean;
      envelope?: SecureLatentEnvelope;
      reason: string;
      haal?: HaalSnapshot;
      state?: LiveKernelState;
    };
  },
  openTslep: async (payload: {
    envelope: SecureLatentEnvelope;
    expectedOrgId: string;
    expectedModelId?: string;
    expectedModelVersion?: string;
  }) => {
    const res = await fetch('/api/tslep/v1/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as {
      ok: boolean;
      plaintext?: string;
      reason: string;
      ruleViolated?: string;
      haal?: HaalSnapshot;
    };
  },
  catalogExportUrl: () => '/api/hypercore/catalog/export',
};
