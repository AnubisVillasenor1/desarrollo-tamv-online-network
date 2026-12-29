import type { HaalSnapshot, SpecializedRuntime } from '../../lib/hypercoreApi';
import type { LiveFederationNode, LiveKernelState, LivePipelineRun } from '../../lib/runtimeApi';
import type { LiveNavSection } from '../TopBar';

export type LayerFilter =
  | 'all'
  | 'purpose'
  | 'causal'
  | 'federations'
  | 'runtimes'
  | 'subsystems'
  | 'hcu'
  | 'external';

export type HcuScenarioId = 'baseline' | 'conservative' | 'collaborative';

export interface HcuAtomMeta {
  domainId: string;
  domainNameEs: string;
  influenceX: number;
  riskY: number;
  evidenceZ: number;
  status: string;
}

export type CameraPresetId =
  | 'orbital'
  | 'purpose'
  | 'causal'
  | 'heptafederation'
  | 'subsystems'
  | 'topdown';

export type SsacRuntimeState =
  | 'CONNECTED'
  | 'DEGRADED'
  | 'ISLAND'
  | 'QUARANTINED'
  | 'RECOVERY_PENDING';

export interface TrkiSubsystemSummary {
  id: string;
  federationId: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
  name: string;
  role: string;
  status: 'OPERATIONAL_LOCAL' | 'CONTRACT_WIRED' | 'SPECIFIED';
}

export interface TrkiTopologySnapshot {
  metrics?: {
    policyVersion: string;
    consentEpoch: number;
    factoryExecutions: number;
    cacheHits: number;
    cacheMisses: number;
    cacheHitRate: number;
    requestsPerSecond60s: number;
    p50Ms: number;
    p95Ms: number;
  };
  ssac?: {
    activeSurvivorId: string | null;
    globalAuthorityAllowed: boolean;
    states: Record<string, SsacRuntimeState>;
    leases: Record<string, { leaseId: string; runtimeId: string; expiresAt: string; signatureEd25519B64: string }>;
    subsystems24: TrkiSubsystemSummary[];
  };
}

export type TopologyNodeKind =
  | 'core'
  | 'causal'
  | 'federation'
  | 'runtime'
  | 'subsystem'
  | 'hcu'
  | 'external'
  | 'user'
  | 'intake'
  | 'openscience'
  | 'outcome';

export interface TopologyNodeSpec {
  id: string;
  label: string;
  shortLabel: string;
  subLabel: string;
  kind: TopologyNodeKind;
  layer: LayerFilter;
  position: [number, number, number];
  accentHex: number;
  targetSection: LiveNavSection;
  federationId?: 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
  pole?: 'A' | 'B';
  stageKey?: string;
  hcuMeta?: HcuAtomMeta;
  maturity?: 'LOCAL_REAL' | 'CONTRACT_READY' | 'CONCEPTUAL';
  description: string;
}

export interface TopologyEdgeSpec {
  id: string;
  from: string;
  to: string;
  channel:
    | 'causal'
    | 'feedback'
    | 'federation'
    | 'duality'
    | 'tslep'
    | 'subsystem'
    | 'hcu'
    | 'external'
    | 'bookpi'
    | 'user'
    | 'intake'
    | 'openscience'
    | 'outcome';
  colorHex: number;
  arcHeight: number;
  baseSpeed: number;
  packetsCount: number;
  thickness: number;
  federationId?: string;
  stagePair?: [string, string];
  hcuSign?: 1 | -1;
}

export interface SelectedTopologyEntity {
  spec: TopologyNodeSpec;
  fedNode?: LiveFederationNode;
  runtime?: SpecializedRuntime;
  ssacState?: SsacRuntimeState;
  ssacLeaseId?: string;
  subsystem?: TrkiSubsystemSummary;
  stageStatus?: 'ok' | 'bloqueado' | 'error' | 'idle';
}

export interface ProjectedLabel {
  id: string;
  label: string;
  sub: string;
  kind: TopologyNodeKind;
  x: number;
  y: number;
  visible: boolean;
  color: string;
  dimmed: boolean;
}

export interface TopologyLiveInputs {
  kernel: LiveKernelState;
  activeRun: LivePipelineRun | null;
  running: boolean;
  haal: HaalSnapshot | null;
  trki: TrkiTopologySnapshot | null;
  repoCount: number;
  nowMs: number;
}
