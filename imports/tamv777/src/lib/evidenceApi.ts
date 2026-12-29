import type { LiveKernelState } from './runtimeApi';

export type EvidenceLevelKey =
  | 'declarada'
  | 'documentada'
  | 'implementada'
  | 'probada'
  | 'desplegada'
  | 'verificada';

export type EvidenceLevelStatus = 'confirmed' | 'partial' | 'missing';

export interface BytePatch {
  index: number;
  startByte: number;
  endByte: number;
  byteLength: number;
  entropyBits: number;
  utf8Preview: string;
  hexPreview: string;
  splitReason: 'entropy_spike' | 'max_patch_bytes' | 'end_of_stream';
}

export interface BytePatchAnalysis {
  inputChars: number;
  inputBytes: number;
  entropyThresholdBits: number;
  maxPatchBytes: number;
  patchCount: number;
  avgPatchBytes: number;
  meanEntropyBits: number;
  peakEntropyBits: number;
  estimatedSubwordTokens: number;
  patchToSubwordRatio: number;
  fixed4BytePatchCount: number;
  losslessRoundTrip: boolean;
  rawBytesSha256: string;
  patchPlanSha256: string;
  patches: BytePatch[];
  architecturalNote: string;
  latencyMs: number;
}

export interface AirepTraceEntry {
  index: number;
  traceId: string;
  timestamp: string;
  proposer: 'isabella-model' | 'operador' | 'sistema-local';
  authorizer: 'hypercore-gov' | 'quarantine-gate' | 'bookpi-kernel';
  executor: 'haal-toip' | 'msr-ledger' | 'hitl-queue' | 'ninguno';
  intent: string;
  reasoningSummary: string;
  action: string;
  outcome: 'ALLOWED' | 'PENDING_HUMAN' | 'DENIED' | 'QUARANTINE' | 'REVIEW_REQUIRED' | 'RECORDED';
  bytePatchDigest: string;
  tupleId: string | null;
  quarantineVerdict: string | null;
  referenceId: string | null;
  prevHash: string;
  hash: string;
}

export interface AibomFileDigest {
  relativePath: string;
  role: string;
  sizeBytes: number;
  sha256: string;
  exists: boolean;
}

export interface AibomDependency {
  name: string;
  declaredVersion: string;
  category: 'runtime' | 'ui' | 'crypto-auth' | 'ai-provider' | 'dev-test';
  control: 'propio' | 'open-source-local' | 'proveedor-externo';
  exitOption: string;
}

export interface AibomManifest {
  schema: 'tamv.aibom.v1';
  generatedAt: string;
  manifestSha256: string;
  runtimeModelPolicy: {
    untrustedProposer: true;
    externalAuthorizationRequired: true;
    executionOutsideModel: true;
    localByteLevelPrecheck: true;
    notes: string;
  };
  files: AibomFileDigest[];
  dependencies: AibomDependency[];
  missingFiles: string[];
}

export interface AibomDriftReport {
  checkedAt: string;
  hasBaseline: boolean;
  baselineGeneratedAt: string | null;
  baselineManifestSha256: string | null;
  currentManifestSha256: string;
  status: 'NO_BASELINE' | 'MATCH' | 'DRIFT_DETECTED';
  changedFiles: Array<{
    relativePath: string;
    baselineSha256: string | null;
    currentSha256: string | null;
    change: 'modified' | 'added' | 'removed';
  }>;
}

export interface EvidenceCapabilityRow {
  id: string;
  capability: string;
  domain: string;
  levels: Record<EvidenceLevelKey, EvidenceLevelStatus>;
  sourceArtifacts: string[];
  limits: string;
  uncertaintyNote: string;
  references: string[];
}

export interface InterdependenceLayer {
  layer: string;
  controlledLocally: string;
  externalDependencies: string;
  exitOption: string;
  honestAssessment: string;
}

export interface LiteratureReference {
  key: string;
  year: number;
  title: string;
  focus: string;
  howApplied: string;
}

export interface EvidenceSnapshot {
  airepTraces: AirepTraceEntry[];
  airepIntegrity: {
    valid: boolean;
    checked: number;
    brokenAt: number | null;
    reason: string;
  };
  currentAibom: AibomManifest;
  aibomDrift: AibomDriftReport;
  evidenceLadder: EvidenceCapabilityRow[];
  interdependenceMatrix: InterdependenceLayer[];
  literatureIndex: LiteratureReference[];
  modelSeparationContract: {
    roleOfModel: string;
    roleOfHyperCore: string;
    roleOfHaal: string;
    roleOfToip: string;
    honestyCaveat: string;
  };
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Error HTTP ${res.status}`);
  }
  return data;
}

export const evidenceApi = {
  getState: () => reqJson<EvidenceSnapshot>('/api/evidence/v1/state'),
  analyzeBytes: (payload: {
    text: string;
    entropyThresholdBits?: number;
    maxPatchBytes?: number;
  }) =>
    reqJson<{ analysis: BytePatchAnalysis }>('/api/evidence/v1/byte-analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  recordAirep: (payload: {
    intent: string;
    reasoningSummary?: string;
    action?: string;
    proposer?: AirepTraceEntry['proposer'];
    authorizer?: AirepTraceEntry['authorizer'];
    executor?: AirepTraceEntry['executor'];
    outcome?: AirepTraceEntry['outcome'];
  }) =>
    reqJson<{ entry: AirepTraceEntry; evidence: EvidenceSnapshot; state: LiveKernelState }>(
      '/api/evidence/v1/airep/record',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    ),
  verifyAirep: () => reqJson<EvidenceSnapshot['airepIntegrity']>('/api/evidence/v1/airep/verify'),
  pinAibom: () =>
    reqJson<{ manifest: AibomManifest; evidence: EvidenceSnapshot; state: LiveKernelState }>(
      '/api/evidence/v1/aibom/pin',
      { method: 'POST' }
    ),
  getAibomDownloadUrl: () => '/api/evidence/v1/aibom',
};
