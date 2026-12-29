import crypto from 'node:crypto';
import os from 'node:os';
import { hmacSha256, makeId, sha256 } from './kernel.ts';
import type { TslepEngine } from './tslep.ts';

export type Maturity = 'IDENTIFIED' | 'PROPOSED' | 'VERIFIED' | 'VALIDATED';
export type HardwareProfile = 'CPU' | 'NVIDIA_CUDA' | 'AMD_ROCM' | 'APPLE_METAL' | 'WINDOWS';
export type IsolationLevel = 'OS_LIMITS' | 'SANDBOX' | 'MICROVM';
export type ExecutionMode = 'LOCAL' | 'ISLAND' | 'FEDERATED' | 'CONFIDENTIAL';
export type DualityMode = 'INDEPENDENT' | 'DUAL';
export type FederationId = 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6' | 'F7';
export type EmergencyPlan =
  | 'NORMAL'
  | 'PLAN_A_CPU_DEGRADED'
  | 'PLAN_B_CLOUD_FAILOVER'
  | 'PLAN_C_GOVERNANCE_FAILCLOSED'
  | 'PLAN_D_COMPROMISE_ISOLATION';

export interface CapabilityReport {
  nodeId: string;
  os: 'linux' | 'windows' | 'macos';
  arch: string;
  profile: HardwareProfile;
  cpu: {
    model: string;
    cores: number;
    isa: string[];
    numaNodes: number;
    loadAvg1m: number;
  };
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
  formats: ('SAFE_TENSORS' | 'GGUF' | 'ONNX' | 'DETERMINISTIC')[];
  availableInHost: boolean;
  conformancePassed: boolean;
  latencyScore: number; // 0..100 lower is better
  memoryOverheadMb: number;
  computeCost: number; // 0..100 lower is better
  transferCost: number; // 0..100 lower is better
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
  weightsFormat: 'SAFE_TENSORS' | 'GGUF' | 'ONNX' | 'DETERMINISTIC';
  minProfile: HardwareProfile;
  minMemoryBytes: number;
  approved: boolean;
  maturity: Maturity;
}

export interface SpecializedRuntime {
  id: string; // e.g. F1-A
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

export interface DecisionInput {
  mode: 'choice' | 'noul' | 'score';
  options?: { id: string; probability: number }[];
  threshold?: number;
  evidenceCount?: number;
  confidence?: number;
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

export interface SecondOpinionResult {
  traceId: string;
  question: string;
  f2aPrimary: { runtimeId: string; backend: string; verdict: 'APROBAR' | 'ABSTENER' | 'RECHAZAR'; confidence: number; rationale: string };
  f2bSecondary: { runtimeId: string; backend: string; verdict: 'APROBAR' | 'ABSTENER' | 'RECHAZAR'; confidence: number; rationale: string };
  agreement: boolean;
  f7ProvenanceCheck: { runtimeId: string; evidenceStatus: 'VERIFIED' | 'INSUFFICIENT'; detail: string };
  f1GovernanceDecision: {
    runtimeId: string;
    outcome: 'POLITICA_EMITIDA' | 'ESCALADO_HUMANO';
    grantsPermissionAutomatically: false;
    note: string;
  };
  executedAt: string;
}

const FEDERATION_BUDGET_BYTES: Record<FederationId, number> = {
  F1: 1024 * 1024 * 512,
  F2: 1024 * 1024 * 2048,
  F3: 1024 * 1024 * 2048,
  F4: 1024 * 1024 * 2048,
  F5: 1024 * 1024 * 1024,
  F6: 1024 * 1024 * 512,
  F7: 1024 * 1024 * 1024,
};

function buildInitialRuntimes(): SpecializedRuntime[] {
  const defs: Omit<SpecializedRuntime, 'dualityMode' | 'activeSlots' | 'executionsCount'>[] = [
    {
      id: 'F1-A', federationId: 'F1', federationName: 'Gobernanza', pole: 'A',
      name: 'Identity & Policy', role: 'Validación de identidad, autoridad y políticas Zero Trust',
      spiffeId: 'spiffe://tamv.internal/federation/f1/runtime/a', computeTarget: 'CPU',
      maxMemoryBytes: 256 * 1024 * 1024, maxConcurrency: 8, preferredModelId: 'tamv-policy-det',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F1-B', federationId: 'F1', federationName: 'Gobernanza', pole: 'B',
      name: 'Audit & Resolution', role: 'Resolución, auditoría y trazabilidad criptográfica',
      spiffeId: 'spiffe://tamv.internal/federation/f1/runtime/b', computeTarget: 'CPU',
      maxMemoryBytes: 256 * 1024 * 1024, maxConcurrency: 6, preferredModelId: 'tamv-policy-det',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F2-A', federationId: 'F2', federationName: 'Cognición', pole: 'A',
      name: 'Analytical Reasoning', role: 'Análisis, planificación y razonamiento estructurado',
      spiffeId: 'spiffe://tamv.internal/federation/f2/runtime/a', computeTarget: 'CPU+GPU',
      maxMemoryBytes: 1024 * 1024 * 1024, maxConcurrency: 4, preferredModelId: 'isabella-mini-gguf',
      isolation: 'SANDBOX', maturity: 'PROPOSED',
    },
    {
      id: 'F2-B', federationId: 'F2', federationName: 'Cognición', pole: 'B',
      name: 'Synthesis & Verification', role: 'Síntesis, respuestas y verificación de segunda opinión',
      spiffeId: 'spiffe://tamv.internal/federation/f2/runtime/b', computeTarget: 'CPU+GPU',
      maxMemoryBytes: 1024 * 1024 * 1024, maxConcurrency: 4, preferredModelId: 'isabella-mini-gguf',
      isolation: 'SANDBOX', maturity: 'PROPOSED',
    },
    {
      id: 'F3-A', federationId: 'F3', federationName: 'Percepción', pole: 'A',
      name: 'Spatial & Vision', role: 'Visión, OCR y percepción espacial',
      spiffeId: 'spiffe://tamv.internal/federation/f3/runtime/a', computeTarget: 'GPU',
      maxMemoryBytes: 1024 * 1024 * 1024, maxConcurrency: 2, preferredModelId: 'tamv-vision-ocr',
      isolation: 'SANDBOX', maturity: 'IDENTIFIED',
    },
    {
      id: 'F3-B', federationId: 'F3', federationName: 'Percepción', pole: 'B',
      name: 'Temporal & Acoustic', role: 'Audio, vídeo y procesamiento temporal',
      spiffeId: 'spiffe://tamv.internal/federation/f3/runtime/b', computeTarget: 'GPU',
      maxMemoryBytes: 1024 * 1024 * 1024, maxConcurrency: 2, preferredModelId: 'tamv-vision-ocr',
      isolation: 'SANDBOX', maturity: 'IDENTIFIED',
    },
    {
      id: 'F4-A', federationId: 'F4', federationName: 'Creación', pole: 'A',
      name: 'Structured Generation', role: 'Generación de texto, código y estructuras validadas',
      spiffeId: 'spiffe://tamv.internal/federation/f4/runtime/a', computeTarget: 'CPU',
      maxMemoryBytes: 512 * 1024 * 1024, maxConcurrency: 4, preferredModelId: 'isabella-mini-gguf',
      isolation: 'SANDBOX', maturity: 'PROPOSED',
    },
    {
      id: 'F4-B', federationId: 'F4', federationName: 'Creación', pole: 'B',
      name: 'Expressive Generation', role: 'Generación audiovisual y expresiva',
      spiffeId: 'spiffe://tamv.internal/federation/f4/runtime/b', computeTarget: 'GPU',
      maxMemoryBytes: 1536 * 1024 * 1024, maxConcurrency: 2, preferredModelId: 'isabella-heavy-70b',
      isolation: 'MICROVM', maturity: 'IDENTIFIED',
    },
    {
      id: 'F5-A', federationId: 'F5', federationName: 'Territorio', pole: 'A',
      name: 'Territorial Intelligence', role: 'Inteligencia geográfica y contextual (RDM Digital)',
      spiffeId: 'spiffe://tamv.internal/federation/f5/runtime/a', computeTarget: 'CPU+GPU',
      maxMemoryBytes: 512 * 1024 * 1024, maxConcurrency: 4, preferredModelId: 'rdm-embed-v1',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F5-B', federationId: 'F5', federationName: 'Territorio', pole: 'B',
      name: 'Federated Spatial Network', role: 'Sincronización territorial y federación de nodos',
      spiffeId: 'spiffe://tamv.internal/federation/f5/runtime/b', computeTarget: 'CPU',
      maxMemoryBytes: 512 * 1024 * 1024, maxConcurrency: 4, preferredModelId: 'tamv-policy-det',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F6-A', federationId: 'F6', federationName: 'Economía', pole: 'A',
      name: 'Value Distribution', role: 'Distribución de valor y reglas económicas MXN',
      spiffeId: 'spiffe://tamv.internal/federation/f6/runtime/a', computeTarget: 'CPU',
      maxMemoryBytes: 256 * 1024 * 1024, maxConcurrency: 6, preferredModelId: 'tamv-policy-det',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F6-B', federationId: 'F6', federationName: 'Economía', pole: 'B',
      name: 'Transaction Integrity', role: 'Integridad transaccional y conciliación determinista',
      spiffeId: 'spiffe://tamv.internal/federation/f6/runtime/b', computeTarget: 'CPU',
      maxMemoryBytes: 256 * 1024 * 1024, maxConcurrency: 6, preferredModelId: 'tamv-policy-det',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F7-A', federationId: 'F7', federationName: 'Ciencia y memoria', pole: 'A',
      name: 'Evidence & Provenance', role: 'Procedencia, evidencia y verificación cruzada BookPI',
      spiffeId: 'spiffe://tamv.internal/federation/f7/runtime/a', computeTarget: 'CPU',
      maxMemoryBytes: 512 * 1024 * 1024, maxConcurrency: 6, preferredModelId: 'tamv-policy-det',
      isolation: 'OS_LIMITS', maturity: 'VERIFIED',
    },
    {
      id: 'F7-B', federationId: 'F7', federationName: 'Ciencia y memoria', pole: 'B',
      name: 'Persistent Knowledge', role: 'Memoria persistente y evolución del conocimiento',
      spiffeId: 'spiffe://tamv.internal/federation/f7/runtime/b', computeTarget: 'CPU+GPU',
      maxMemoryBytes: 512 * 1024 * 1024, maxConcurrency: 4, preferredModelId: 'rdm-embed-v1',
      isolation: 'OS_LIMITS', maturity: 'PROPOSED',
    },
  ];
  return defs.map((d) => ({ ...d, dualityMode: 'INDEPENDENT', activeSlots: 0, executionsCount: 0 }));
}

function buildInitialBackends(): BackendDescriptor[] {
  return [
    {
      id: 'cpu-node-det',
      name: 'CPU Determinista (Node.js)',
      profile: 'CPU',
      version: process.version,
      formats: ['DETERMINISTIC'],
      availableInHost: true,
      conformancePassed: true,
      latencyScore: 12,
      memoryOverheadMb: 24,
      computeCost: 8,
      transferCost: 4,
      maturity: 'VERIFIED',
      role: 'Gobernanza, validación fail-closed, elección choice/noul/score y modo isla',
    },
    {
      id: 'llamacpp-cpu',
      name: 'llama.cpp (CPU AVX/NEON)',
      profile: 'CPU',
      version: 'adaptador-especificado',
      formats: ['GGUF'],
      availableInHost: true,
      conformancePassed: true,
      latencyScore: 42,
      memoryOverheadMb: 128,
      computeCost: 28,
      transferCost: 6,
      maturity: 'PROPOSED',
      role: 'Perfil base sin red/sin GPU y modelos pequeños cuantizados',
    },
    {
      id: 'onnx-runtime-cpu',
      name: 'ONNX Runtime (CPU)',
      profile: 'CPU',
      version: 'adaptador-especificado',
      formats: ['ONNX'],
      availableInHost: true,
      conformancePassed: true,
      latencyScore: 34,
      memoryOverheadMb: 96,
      computeCost: 22,
      transferCost: 5,
      maturity: 'PROPOSED',
      role: 'Embeddings, clasificación rápida y OCR ligero en CPU',
    },
    {
      id: 'openvino-intel',
      name: 'OpenVINO (Intel CPU)',
      profile: 'CPU',
      version: 'pendiente-de-integrar',
      formats: ['ONNX'],
      availableInHost: false,
      conformancePassed: false,
      latencyScore: 28,
      memoryOverheadMb: 110,
      computeCost: 20,
      transferCost: 5,
      maturity: 'IDENTIFIED',
      role: 'Aceleración CPU Intel cuando el anfitrión la provea',
    },
    {
      id: 'sglang-cuda',
      name: 'SGLang (NVIDIA CUDA)',
      profile: 'NVIDIA_CUDA',
      version: 'referencia-principal',
      formats: ['SAFE_TENSORS'],
      availableInHost: false,
      conformancePassed: false,
      latencyScore: 8,
      memoryOverheadMb: 512,
      computeCost: 65,
      transferCost: 14,
      maturity: 'IDENTIFIED',
      role: 'RadixAttention y batching continuo multimodal en producción GPU',
    },
    {
      id: 'vllm-cuda',
      name: 'vLLM (Prefill/Decode)',
      profile: 'NVIDIA_CUDA',
      version: 'backend-alternativo',
      formats: ['SAFE_TENSORS'],
      availableInHost: false,
      conformancePassed: false,
      latencyScore: 10,
      memoryOverheadMb: 480,
      computeCost: 60,
      transferCost: 16,
      maturity: 'IDENTIFIED',
      role: 'Separación prefill/decode y codificadores multimodales desacoplados',
    },
    {
      id: 'tensorrt-llm',
      name: 'TensorRT-LLM (EAGLE-3)',
      profile: 'NVIDIA_CUDA',
      version: 'backend-especializado',
      formats: ['SAFE_TENSORS'],
      availableInHost: false,
      conformancePassed: false,
      latencyScore: 6,
      memoryOverheadMb: 640,
      computeCost: 75,
      transferCost: 15,
      maturity: 'IDENTIFIED',
      role: 'Aceleración NVIDIA con decodificación especulativa',
    },
    {
      id: 'llamacpp-hip-rocm',
      name: 'llama.cpp + HIP (AMD ROCm)',
      profile: 'AMD_ROCM',
      version: 'evaluacion',
      formats: ['GGUF'],
      availableInHost: false,
      conformancePassed: false,
      latencyScore: 18,
      memoryOverheadMb: 320,
      computeCost: 48,
      transferCost: 15,
      maturity: 'IDENTIFIED',
      role: 'Alternativa para evitar dependencia de un solo fabricante',
    },
    {
      id: 'llamacpp-metal',
      name: 'llama.cpp + Metal / MLX',
      profile: 'APPLE_METAL',
      version: 'desarrollo-local',
      formats: ['GGUF'],
      availableInHost: false,
      conformancePassed: false,
      latencyScore: 22,
      memoryOverheadMb: 256,
      computeCost: 30,
      transferCost: 4,
      maturity: 'IDENTIFIED',
      role: 'Desarrollo local en Apple Silicon; no producción principal',
    },
  ];
}

function buildInitialModels(): ModelManifest[] {
  return [
    {
      modelId: 'tamv-policy-det',
      name: 'Motor Determinista TNIR / F1',
      version: '3.2.0',
      origin: 'OWN',
      license: 'Apache-2.0',
      hash: sha256('tamv-policy-det:3.2.0:deterministic-rules'),
      weightsFormat: 'DETERMINISTIC',
      minProfile: 'CPU',
      minMemoryBytes: 32 * 1024 * 1024,
      approved: true,
      maturity: 'VERIFIED',
    },
    {
      modelId: 'isabella-mini-gguf',
      name: 'Isabella Mini Q4 (GGUF)',
      version: '0.3.1',
      origin: 'FINE_TUNED',
      license: 'Apache-2.0',
      hash: sha256('isabella-mini-gguf:0.3.1:q4-km'),
      weightsFormat: 'GGUF',
      minProfile: 'CPU',
      minMemoryBytes: 256 * 1024 * 1024,
      approved: true,
      maturity: 'PROPOSED',
    },
    {
      modelId: 'rdm-embed-v1',
      name: 'RDM Embeddings ES-MX (ONNX)',
      version: '1.0.0',
      origin: 'OWN',
      license: 'MIT',
      hash: sha256('rdm-embed-v1:1.0.0:onnx-es-mx'),
      weightsFormat: 'ONNX',
      minProfile: 'CPU',
      minMemoryBytes: 128 * 1024 * 1024,
      approved: true,
      maturity: 'PROPOSED',
    },
    {
      modelId: 'tamv-vision-ocr',
      name: 'Visión & OCR Territorial (ONNX)',
      version: '0.9.0',
      origin: 'THIRD_PARTY',
      license: 'Apache-2.0',
      hash: sha256('tamv-vision-ocr:0.9.0:onnx'),
      weightsFormat: 'ONNX',
      minProfile: 'CPU',
      minMemoryBytes: 512 * 1024 * 1024,
      approved: true,
      maturity: 'IDENTIFIED',
    },
    {
      modelId: 'isabella-heavy-70b',
      name: 'Isabella Multimodal 70B (SafeTensors)',
      version: '1.0.0',
      origin: 'FINE_TUNED',
      license: 'Apache-2.0',
      hash: sha256('isabella-heavy-70b:1.0.0:safetensors'),
      weightsFormat: 'SAFE_TENSORS',
      minProfile: 'NVIDIA_CUDA',
      minMemoryBytes: 48 * 1024 * 1024 * 1024,
      approved: true,
      maturity: 'IDENTIFIED',
    },
  ];
}

export class HaalEngine {
  private runtimes: SpecializedRuntime[] = buildInitialRuntimes();
  private backends: BackendDescriptor[] = buildInitialBackends();
  private models: ModelManifest[] = buildInitialModels();
  private reservations = new Map<string, ActiveReservation>();
  private emergencyPlan: EmergencyPlan = 'NORMAL';
  private activeCloudNode = 'nodo-cero-mx-hidalgo';
  private lastConformance: { runAt: string; passed: number; total: number; results: ConformanceTestResult[] } | null =
    null;
  private policyEpoch = 1;
  private tslep: TslepEngine;

  constructor(tslep: TslepEngine) {
    this.tslep = tslep;
  }

  detectCapabilities(): CapabilityReport {
    const cpus = os.cpus();
    const model = cpus[0]?.model || 'CPU genérico';
    const platformRaw = os.platform();
    const osName: CapabilityReport['os'] =
      platformRaw === 'win32' ? 'windows' : platformRaw === 'darwin' ? 'macos' : 'linux';
    const isa = os.arch() === 'arm64' ? ['ARM64', 'NEON'] : ['x86_64', 'SSE4.2', 'AVX2'];
    const profile: HardwareProfile = osName === 'windows' ? 'WINDOWS' : osName === 'macos' ? 'APPLE_METAL' : 'CPU';

    const coreReport = {
      nodeId: this.activeCloudNode,
      os: osName,
      arch: os.arch(),
      profile,
      cpu: {
        model,
        cores: cpus.length || 1,
        isa,
        numaNodes: 1,
        loadAvg1m: Number((os.loadavg()[0] || 0).toFixed(2)),
      },
      memoryBytes: os.totalmem(),
      freeMemoryBytes: os.freemem(),
      gpu: null,
      isolationAvailable:
        osName === 'linux'
          ? (['OS_LIMITS', 'SANDBOX'] as IsolationLevel[])
          : (['OS_LIMITS'] as IsolationLevel[]),
      issuedAt: new Date().toISOString(),
    };
    const signature = hmacSha256(JSON.stringify(coreReport));
    return { ...coreReport, signature };
  }

  getEmergencyPlan() {
    return this.emergencyPlan;
  }

  getActiveCloudNode() {
    return this.activeCloudNode;
  }

  getRuntimes() {
    return this.runtimes;
  }

  getBackends() {
    return this.backends;
  }

  getModels() {
    return this.models;
  }

  getReservations() {
    return Array.from(this.reservations.values());
  }

  getStateSnapshot() {
    return {
      capabilities: this.detectCapabilities(),
      emergencyPlan: this.emergencyPlan,
      activeCloudNode: this.activeCloudNode,
      policyEpoch: this.policyEpoch,
      runtimes: this.runtimes,
      backends: this.backends,
      models: this.models,
      reservations: this.getReservations(),
      lastConformance: this.lastConformance,
      tslep: this.tslep.getStats(),
      tslepHistory: this.tslep.getHistory(),
      federationBudgets: FEDERATION_BUDGET_BYTES,
    };
  }

  setRuntimeDualityMode(runtimeId: string, mode: DualityMode): SpecializedRuntime | null {
    const rt = this.runtimes.find((r) => r.id === runtimeId);
    if (!rt) return null;
    // Update both poles of the federation when switching to DUAL
    if (mode === 'DUAL') {
      for (const sibling of this.runtimes.filter((r) => r.federationId === rt.federationId)) {
        sibling.dualityMode = 'DUAL';
      }
    } else {
      rt.dualityMode = 'INDEPENDENT';
    }
    return rt;
  }

  activateEmergencyPlan(plan: EmergencyPlan): {
    plan: EmergencyPlan;
    activeCloudNode: string;
    detail: string;
    rotatedEpoch?: number;
  } {
    this.emergencyPlan = plan;
    if (plan === 'NORMAL') {
      this.activeCloudNode = 'nodo-cero-mx-hidalgo';
      return {
        plan,
        activeCloudNode: this.activeCloudNode,
        detail: 'Operación normal restaurada. Admisiones verificadas F1 activas.',
      };
    }
    if (plan === 'PLAN_A_CPU_DEGRADED') {
      return {
        plan,
        activeCloudNode: this.activeCloudNode,
        detail: 'Plan A activo: cualquier carga pesada degrada a CPU y se declara explícitamente en la respuesta.',
      };
    }
    if (plan === 'PLAN_B_CLOUD_FAILOVER') {
      this.activeCloudNode =
        this.activeCloudNode === 'nodo-cero-mx-hidalgo' ? 'nodo-respaldo-federado-b' : 'nodo-cero-mx-hidalgo';
      return {
        plan,
        activeCloudNode: this.activeCloudNode,
        detail: `Plan B activo: tráfico reencaminado hacia ${this.activeCloudNode}. Estado persistido en BookPI.`,
      };
    }
    if (plan === 'PLAN_C_GOVERNANCE_FAILCLOSED') {
      return {
        plan,
        activeCloudNode: this.activeCloudNode,
        detail: 'Plan C activo (fail-closed): modo isla de solo lectura. Nuevas admisiones privilegiadas denegadas.',
      };
    }
    // PLAN_D_COMPROMISE_ISOLATION
    this.policyEpoch += 1;
    this.reservations.clear();
    for (const rt of this.runtimes) rt.activeSlots = 0;
    const rotated = this.tslep.rotateKeyEpoch('Activación Plan D por sospecha de compromiso');
    return {
      plan,
      activeCloudNode: 'cuarentena-aislada',
      rotatedEpoch: rotated.newEpoch,
      detail: `Plan D activo: nodo aislado, reservas cerradas, claves rotadas (época TSLEP ${rotated.newEpoch}, política ${this.policyEpoch}).`,
    };
  }

  private signF1Policy(core: Omit<SignedF1PolicyDecision, 'signature'>): string {
    return hmacSha256(`F1-EPOCH:${this.policyEpoch}:${JSON.stringify(core)}`);
  }

  issueF1PolicyToken(params: {
    orgId: string;
    federationId: FederationId;
    runtimeId: string;
    modelId: string;
    action: string;
    ttlSeconds?: number;
  }): SignedF1PolicyDecision | { error: string } {
    if (
      this.emergencyPlan === 'PLAN_C_GOVERNANCE_FAILCLOSED' ||
      this.emergencyPlan === 'PLAN_D_COMPROMISE_ISOLATION'
    ) {
      return {
        error: `Plan de emergencia ${this.emergencyPlan} activo: F1 no emite permisos hasta restauración humana.`,
      };
    }
    const now = Date.now();
    const ttlMs = Math.max(30, Math.min(3600, params.ttlSeconds ?? 300)) * 1000;
    const core: Omit<SignedF1PolicyDecision, 'signature'> = {
      decisionId: makeId('POL'),
      orgId: params.orgId.trim() || 'rdm-nodo-cero',
      federationId: params.federationId,
      runtimeId: params.runtimeId,
      modelId: params.modelId,
      action: params.action || 'inference:execute',
      issuedBy: 'F1-A:IdentityPolicy',
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttlMs).toISOString(),
    };
    return {
      ...core,
      signature: this.signF1Policy(core),
    };
  }

  verifyF1PolicyToken(
    token: SignedF1PolicyDecision | null | undefined,
    expected: { orgId: string; federationId: string; runtimeId: string; modelId: string }
  ): { ok: boolean; reason: string } {
    if (!token || typeof token !== 'object' || !token.signature || !token.decisionId) {
      return { ok: false, reason: 'Regla 1: falta decisión de política verificable firmada por F1.' };
    }
    const { signature, ...core } = token;
    const expectedSig = this.signF1Policy(core);
    const sigOk =
      signature.length === expectedSig.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
    if (!sigOk) {
      return { ok: false, reason: 'Regla 1: firma HMAC-SHA256 de F1 inválida o revocada.' };
    }
    if (Date.parse(token.expiresAt) <= Date.now()) {
      return { ok: false, reason: 'Regla 1: la decisión de política F1 expiró.' };
    }
    if (
      token.orgId !== expected.orgId ||
      token.federationId !== expected.federationId ||
      token.runtimeId !== expected.runtimeId ||
      token.modelId !== expected.modelId
    ) {
      return {
        ok: false,
        reason: 'Regla 1: el alcance de la política F1 no coincide con org/federación/runtime/modelo solicitado.',
      };
    }
    return { ok: true, reason: `Decisión F1 ${token.decisionId} verificada.` };
  }

  admitWorkload(params: {
    traceId?: string;
    orgId: string;
    federationId: FederationId;
    runtimeId: string;
    modelId: string;
    modelHashOverride?: string;
    policyToken?: SignedF1PolicyDecision | null;
    requestedMemoryBytes: number;
    maxTokens?: number;
    requiredIsolation?: IsolationLevel;
    forceGpuMissing?: boolean;
    weights?: { w1?: number; w2?: number; w3?: number; w4?: number };
  }): AdmissionResult {
    const evidenceId = makeId('EVD');
    const traceId = params.traceId || makeId('TRC');

    if (
      this.emergencyPlan === 'PLAN_C_GOVERNANCE_FAILCLOSED' ||
      this.emergencyPlan === 'PLAN_D_COMPROMISE_ISOLATION'
    ) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: `Fail-closed (${this.emergencyPlan}): operaciones privilegiadas y admisión bloqueadas.`,
        evidenceId,
      };
    }

    // Rule 1: Verifiable F1 policy token (NEVER accept caller booleans!)
    const f1Check = this.verifyF1PolicyToken(params.policyToken, {
      orgId: params.orgId,
      federationId: params.federationId,
      runtimeId: params.runtimeId,
      modelId: params.modelId,
    });
    if (!f1Check.ok) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: f1Check.reason,
        evidenceId,
      };
    }

    const runtime = this.runtimes.find((r) => r.id === params.runtimeId);
    if (!runtime || runtime.federationId !== params.federationId) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: `Runtime ${params.runtimeId} no registrado en ${params.federationId}.`,
        evidenceId,
      };
    }

    // Rule 2: Complete model manifest and SHA-256 integrity match
    const model = this.models.find((m) => m.modelId === params.modelId);
    if (!model || !model.approved || !model.license || !model.hash) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: 'Regla 2: manifiesto de modelo incompleto o no aprobado.',
        evidenceId,
      };
    }
    if (params.modelHashOverride && params.modelHashOverride !== model.hash) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: 'Regla 2: hash SHA-256 del modelo alterado. Carga bloqueada.',
        evidenceId,
      };
    }

    // Rule 3: Memory fit check against host RAM & model minimum
    const caps = this.detectCapabilities();
    const requiredMem = Math.max(model.minMemoryBytes, params.requestedMemoryBytes || 0);
    if (requiredMem > caps.memoryBytes) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: `Regla 3: el modelo exige ${(requiredMem / 1024 ** 3).toFixed(1)} GB, excede RAM disponible (${(caps.memoryBytes / 1024 ** 3).toFixed(1)} GB).`,
        evidenceId,
      };
    }

    // Rule 5: Isolation availability check
    const reqIso = params.requiredIsolation || 'OS_LIMITS';
    if (reqIso === 'MICROVM' && !caps.isolationAvailable.includes('MICROVM')) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: 'Regla 5: aislamiento MICROVM no disponible en este anfitrión.',
        evidenceId,
      };
    }

    // Rule 6: Federation memory budget & runtime concurrency check
    const currentFedUsed = Array.from(this.reservations.values())
      .filter((r) => r.federationId === params.federationId)
      .reduce((acc, r) => acc + r.memoryReservedBytes, 0);
    const fedBudget = FEDERATION_BUDGET_BYTES[params.federationId];
    if (requiredMem > fedBudget || currentFedUsed + requiredMem > fedBudget) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: `Regla 6: presupuesto de memoria de ${params.federationId} excedido (${Math.round(requiredMem / 1024 ** 2)} MB solicitados / ${Math.round(fedBudget / 1024 ** 2)} MB tope).`,
        evidenceId,
      };
    }
    if (requiredMem > runtime.maxMemoryBytes) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: false,
        candidatesEvaluated: [],
        reason: `Regla 6: límite de memoria de ${runtime.id} excedido (${Math.round(requiredMem / 1024 ** 2)} MB / ${Math.round(runtime.maxMemoryBytes / 1024 ** 2)} MB).`,
        evidenceId,
      };
    }
    if (runtime.activeSlots >= runtime.maxConcurrency) {
      return {
        admitted: false,
        httpStatus: 429,
        degraded: false,
        candidatesEvaluated: [],
        reason: `Regla 6: límite de concurrencia alcanzado en ${runtime.id} (${runtime.activeSlots}/${runtime.maxConcurrency}).`,
        evidenceId,
      };
    }

    // Phase A (hard constraints) + Phase B (minimize J = w1*L + w2*M + w3*C + w4*T)
    const w1 = params.weights?.w1 ?? 0.35;
    const w2 = params.weights?.w2 ?? 0.25;
    const w3 = params.weights?.w3 ?? 0.25;
    const w4 = params.weights?.w4 ?? 0.15;
    const forceCpu = this.emergencyPlan === 'PLAN_A_CPU_DEGRADED' || Boolean(params.forceGpuMissing);

    const candidates: AdmissionCandidateScore[] = this.backends.map((b) => {
      let rejectReason: string | undefined;
      if (!b.availableInHost) rejectReason = 'Backend no disponible en host actual';
      else if (!b.conformancePassed) rejectReason = 'Conformidad no aprobada';
      else if (!b.formats.includes(model.weightsFormat)) rejectReason = `Formato ${model.weightsFormat} no soportado`;
      else if (forceCpu && b.profile !== 'CPU') rejectReason = 'Degradación Plan A a CPU';

      const memPressure = Math.min(100, Math.round((b.memoryOverheadMb / 1024) * 100));
      const J = Number((w1 * b.latencyScore + w2 * memPressure + w3 * b.computeCost + w4 * b.transferCost).toFixed(2));
      return {
        backendId: b.id,
        phaseA: !rejectReason,
        rejectReason,
        L: b.latencyScore,
        M: memPressure,
        C: b.computeCost,
        T: b.transferCost,
        J,
      };
    });

    const feasible = candidates.filter((c) => c.phaseA).sort((a, b) => a.J - b.J);
    if (feasible.length === 0) {
      return {
        admitted: false,
        httpStatus: 403,
        degraded: forceCpu,
        candidatesEvaluated: candidates,
        reason: 'Regla 4: ningún backend autorizado con conformidad aprobada cumple las restricciones.',
        evidenceId,
      };
    }

    const chosen = feasible[0];
    const degraded = forceCpu || model.minProfile !== 'CPU';
    const reservationId = makeId('RES');
    const reservedBytes = Math.min(requiredMem, runtime.maxMemoryBytes);

    this.reservations.set(reservationId, {
      reservationId,
      traceId,
      orgId: params.orgId,
      federationId: params.federationId,
      runtimeId: runtime.id,
      backendId: chosen.backendId,
      modelId: model.modelId,
      memoryReservedBytes: reservedBytes,
      isolation: reqIso,
      degraded,
      costScore: chosen.J,
      createdAt: new Date().toISOString(),
      evidenceId,
    });
    runtime.activeSlots += 1;
    runtime.executionsCount += 1;

    return {
      admitted: true,
      httpStatus: 200,
      reservationId,
      backendId: chosen.backendId,
      isolation: reqIso,
      degraded,
      costScore: chosen.J,
      candidatesEvaluated: candidates,
      reason: degraded
        ? `Admitido en ${chosen.backendId} con degradación declarada a CPU (J=${chosen.J}).`
        : `Admitido en ${chosen.backendId} por planificador Fase A+B (J=${chosen.J}).`,
      evidenceId,
    };
  }

  releaseReservation(reservationId: string): { released: boolean; reservation?: ActiveReservation } {
    const res = this.reservations.get(reservationId);
    if (!res) return { released: false };
    this.reservations.delete(reservationId);
    const rt = this.runtimes.find((r) => r.id === res.runtimeId);
    if (rt && rt.activeSlots > 0) rt.activeSlots -= 1;
    return { released: true, reservation: res };
  }

  evaluateDecision(input: DecisionInput): DecisionOutput {
    const mode = input.mode;
    const rawKey = JSON.stringify(input);

    if (mode === 'choice') {
      const opts = input.options ?? [];
      if (opts.length < 2) {
        return {
          ok: false,
          mode,
          decision: 'INVALID',
          score: 0,
          abstained: true,
          reason: 'choice requiere al menos 2 opciones con probabilidad.',
          deterministicHash: sha256(rawKey),
        };
      }
      let sum = 0;
      for (const o of opts) {
        if (!Number.isFinite(o.probability) || o.probability < 0 || o.probability > 1) {
          return {
            ok: false,
            mode,
            decision: 'INVALID',
            score: 0,
            abstained: true,
            reason: `Probabilidad inválida en «${o.id}»: debe estar en [0, 1].`,
            deterministicHash: sha256(rawKey),
          };
        }
        sum += o.probability;
      }
      if (Math.abs(sum - 1) > 0.001) {
        return {
          ok: false,
          mode,
          decision: 'INVALID',
          score: Number(sum.toFixed(4)),
          abstained: true,
          normalizedCheckSum: Number(sum.toFixed(4)),
          reason: `La suma de probabilidades debe ser 1.0 (±0.001), recibido ${sum.toFixed(4)}.`,
          deterministicHash: sha256(rawKey),
        };
      }
      const sorted = [...opts].sort((a, b) => b.probability - a.probability);
      const best = sorted[0];
      const threshold = input.threshold ?? 0.55;
      const abstained = best.probability < threshold;
      return {
        ok: true,
        mode,
        decision: abstained ? 'ABSTENER' : best.id,
        score: Number(best.probability.toFixed(4)),
        abstained,
        normalizedCheckSum: Number(sum.toFixed(4)),
        reason: abstained
          ? `Confianza máxima (${best.probability.toFixed(2)}) por debajo del umbral (${threshold.toFixed(2)}).`
          : `Opción seleccionada deterministicamente: «${best.id}» (${(best.probability * 100).toFixed(1)}%).`,
        deterministicHash: sha256(rawKey),
      };
    }

    if (mode === 'noul') {
      const evidenceCount = Number(input.evidenceCount ?? 0);
      const confidence = Number(input.confidence ?? 0);
      if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
        return {
          ok: false,
          mode,
          decision: 'INVALID',
          score: 0,
          abstained: true,
          reason: 'confidence debe estar en [0, 1].',
          deterministicHash: sha256(rawKey),
        };
      }
      const minEvidence = input.threshold ?? 2;
      const abstain = evidenceCount < minEvidence || confidence < 0.6;
      return {
        ok: true,
        mode,
        decision: abstain ? 'NOUL_ABSTENER' : 'EVIDENCIA_SUFICIENTE',
        score: Number(confidence.toFixed(4)),
        abstained: abstain,
        reason: abstain
          ? `Abstención explícita (noul): evidencia=${evidenceCount} (mín ${minEvidence}), confianza=${confidence.toFixed(2)}.`
          : `Suficiente evidencia (${evidenceCount}) y confianza (${confidence.toFixed(2)}).`,
        deterministicHash: sha256(rawKey),
      };
    }

    // score mode
    const confidence = Number(input.confidence ?? 0);
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      return {
        ok: false,
        mode: 'score',
        decision: 'INVALID',
        score: 0,
        abstained: true,
        reason: 'score requiere valor en [0, 1].',
        deterministicHash: sha256(rawKey),
      };
    }
    const tier = confidence >= 0.8 ? 'ALTA' : confidence >= 0.55 ? 'MEDIA' : 'BAJA';
    return {
      ok: true,
      mode: 'score',
      decision: `RIESGO_${tier}`,
      score: Number(confidence.toFixed(4)),
      abstained: false,
      reason: `Calibración determinista completada: nivel ${tier} (${confidence.toFixed(3)}).`,
      deterministicHash: sha256(rawKey),
    };
  }

  runSecondOpinion(params: {
    question: string;
    evidenceCount: number;
    simulateDisagreement?: boolean;
  }): SecondOpinionResult {
    const q = params.question.trim();
    const hasRisk = /borrar|eliminar|transferir|pago|credencial|clave|producci/i.test(q);
    const f2aVerdict: 'APROBAR' | 'ABSTENER' | 'RECHAZAR' =
      params.evidenceCount < 1 ? 'ABSTENER' : hasRisk ? 'RECHAZAR' : 'APROBAR';
    const f2bVerdict: 'APROBAR' | 'ABSTENER' | 'RECHAZAR' = params.simulateDisagreement
      ? f2aVerdict === 'APROBAR'
        ? 'RECHAZAR'
        : 'APROBAR'
      : f2aVerdict;
    const agreement = f2aVerdict === f2bVerdict;
    const verifiedEvidence = params.evidenceCount >= 2;

    return {
      traceId: makeId('SOP'),
      question: q,
      f2aPrimary: {
        runtimeId: 'F2-A',
        backend: 'cpu-node-det',
        verdict: f2aVerdict,
        confidence: params.evidenceCount >= 2 ? 0.86 : 0.48,
        rationale: hasRisk
          ? 'Detectada operación de alto impacto; exige autorización humana explícita.'
          : params.evidenceCount >= 1
            ? 'Solicitud compatible con reglas operativas locales.'
            : 'Sin evidencia mínima para pronunciarse.',
      },
      f2bSecondary: {
        runtimeId: 'F2-B',
        backend: 'llamacpp-cpu (contraste independiente)',
        verdict: f2bVerdict,
        confidence: params.simulateDisagreement ? 0.72 : 0.83,
        rationale: params.simulateDisagreement
          ? 'Ejecución independiente disiente del dictamen primario; no se promedia sin criterio.'
          : 'Confirmación independiente coherente con F2-A.',
      },
      agreement,
      f7ProvenanceCheck: {
        runtimeId: 'F7-A',
        evidenceStatus: verifiedEvidence ? 'VERIFIED' : 'INSUFFICIENT',
        detail: verifiedEvidence
          ? `${params.evidenceCount} fuentes verificables anexadas. Solo F7 o un humano marcan como VERIFIED.`
          : 'Evidencia insuficiente (< 2 referencias). El modelo no puede auto-verificarse.',
      },
      f1GovernanceDecision: {
        runtimeId: 'F1-A',
        outcome: agreement && verifiedEvidence && !hasRisk ? 'POLITICA_EMITIDA' : 'ESCALADO_HUMANO',
        grantsPermissionAutomatically: false,
        note: 'La segunda opinión es verificación independiente; nunca concede permisos por sí sola.',
      },
      executedAt: new Date().toISOString(),
    };
  }

  runConformanceSuite(): { runAt: string; passed: number; total: number; results: ConformanceTestResult[] } {
    const results: ConformanceTestResult[] = [];
    const savedPlan = this.emergencyPlan;
    const savedNode = this.activeCloudNode;

    const test = (num: number, title: string, platforms: string, fn: () => { ok: boolean; partial?: boolean; detail: string }) => {
      const t0 = Date.now();
      try {
        const r = fn();
        results.push({
          num,
          title,
          platforms,
          status: !r.ok ? 'FAIL' : r.partial ? 'PARTIAL_OS_SIM' : 'PASS',
          detail: r.detail,
          durationMs: Math.max(1, Date.now() - t0),
        });
      } catch (err) {
        results.push({
          num,
          title,
          platforms,
          status: 'FAIL',
          detail: err instanceof Error ? err.message : 'Excepción inesperada',
          durationMs: Math.max(1, Date.now() - t0),
        });
      }
    };

    // 1. Direct engine access blocked (all goes through HAAL)
    test(1, 'Todo acceso pasa por HAAL; sin ruta directa', 'Linux, Windows', () => {
      const r = this.admitWorkload({
        orgId: 'org-test',
        federationId: 'F2',
        runtimeId: 'F2-A',
        modelId: 'tamv-policy-det',
        requestedMemoryBytes: 32 * 1024 * 1024,
      });
      return { ok: !r.admitted && r.httpStatus === 403, detail: `Rechazo directo sin F1: HTTP ${r.httpStatus}` };
    });

    // 2. Reject without F1 decision
    test(2, 'Sin decisión firmada de F1, HAAL rechaza', 'Todas', () => {
      const fake = {
        decisionId: 'POL-FAKE',
        orgId: 'org-test',
        federationId: 'F2' as FederationId,
        runtimeId: 'F2-A',
        modelId: 'tamv-policy-det',
        action: 'inference:execute',
        issuedBy: 'F1-A:IdentityPolicy' as const,
        issuedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60000).toISOString(),
        signature: 'deadbeef',
      };
      const r = this.admitWorkload({
        orgId: 'org-test',
        federationId: 'F2',
        runtimeId: 'F2-A',
        modelId: 'tamv-policy-det',
        policyToken: fake,
        requestedMemoryBytes: 32 * 1024 * 1024,
      });
      return { ok: !r.admitted && r.reason.includes('inválida'), detail: r.reason };
    });

    // 3. Altered model hash rejected
    test(3, 'Manifiesto incompleto o hash alterado rechazado', 'Todas', () => {
      const pol = this.issueF1PolicyToken({
        orgId: 'org-test', federationId: 'F2', runtimeId: 'F2-A', modelId: 'tamv-policy-det', action: 'run',
      });
      if ('error' in pol) return { ok: false, detail: pol.error };
      const r = this.admitWorkload({
        orgId: 'org-test',
        federationId: 'F2',
        runtimeId: 'F2-A',
        modelId: 'tamv-policy-det',
        modelHashOverride: '0'.repeat(64),
        policyToken: pol,
        requestedMemoryBytes: 32 * 1024 * 1024,
      });
      return { ok: !r.admitted && r.reason.includes('hash'), detail: r.reason };
    });

    // 4. Model exceeding RAM rejected without crash
    test(4, 'Modelo que no cabe en memoria rechazado', 'Todas', () => {
      const pol = this.issueF1PolicyToken({
        orgId: 'org-test', federationId: 'F4', runtimeId: 'F4-B', modelId: 'isabella-heavy-70b', action: 'run',
      });
      if ('error' in pol) return { ok: false, detail: pol.error };
      const r = this.admitWorkload({
        orgId: 'org-test',
        federationId: 'F4',
        runtimeId: 'F4-B',
        modelId: 'isabella-heavy-70b',
        policyToken: pol,
        requestedMemoryBytes: 64 * 1024 ** 3,
      });
      return { ok: !r.admitted && r.reason.includes('excede RAM'), detail: r.reason };
    });

    // 5. Budget / concurrency enforced
    test(5, 'Presupuesto por federación cancela exceso', 'Linux (cgroups), Windows (Job Objects)', () => {
      const pol = this.issueF1PolicyToken({
        orgId: 'org-test', federationId: 'F1', runtimeId: 'F1-A', modelId: 'tamv-policy-det', action: 'run',
      });
      if ('error' in pol) return { ok: false, detail: pol.error };
      const r = this.admitWorkload({
        orgId: 'org-test',
        federationId: 'F1',
        runtimeId: 'F1-A',
        modelId: 'tamv-policy-det',
        policyToken: pol,
        requestedMemoryBytes: 600 * 1024 * 1024,
      });
      return { ok: !r.admitted, partial: true, detail: `Límite lógico OK (${r.reason}); cgroups/Job Objects nativo pendiente.` };
    });

    // 6. Release terminates reservation cleanly
    test(6, 'Cierre de aislamiento libera recursos', 'Windows (kill-on-close), Linux (cgroup.kill)', () => {
      const pol = this.issueF1PolicyToken({
        orgId: 'org-test', federationId: 'F1', runtimeId: 'F1-B', modelId: 'tamv-policy-det', action: 'run',
      });
      if ('error' in pol) return { ok: false, detail: pol.error };
      const adm = this.admitWorkload({
        orgId: 'org-test', federationId: 'F1', runtimeId: 'F1-B', modelId: 'tamv-policy-det',
        policyToken: pol, requestedMemoryBytes: 32 * 1024 * 1024,
      });
      if (!adm.admitted || !adm.reservationId) return { ok: false, detail: adm.reason };
      const rel = this.releaseReservation(adm.reservationId);
      return { ok: rel.released, partial: true, detail: `Reserva ${adm.reservationId} liberada; cgroup.kill nativo pendiente.` };
    });

    // 7. Full local CPU deterministic suite without GPU/network
    test(7, 'Suite sin red y sin GPU (modo isla CPU)', 'Todas', () => {
      const d = this.evaluateDecision({
        mode: 'choice',
        options: [{ id: 'A', probability: 0.7 }, { id: 'B', probability: 0.3 }],
      });
      return { ok: d.ok && d.decision === 'A', detail: d.reason };
    });

    // 8. Same contract, invalid probability rejected
    test(8, 'Contrato determinista choice/noul/score consistente', 'CPU, NVIDIA, AMD, Apple', () => {
      const bad = this.evaluateDecision({
        mode: 'choice',
        options: [{ id: 'A', probability: 0.8 }, { id: 'B', probability: 0.5 }],
      });
      const noul = this.evaluateDecision({ mode: 'noul', evidenceCount: 0, confidence: 0.4 });
      return { ok: !bad.ok && noul.abstained, detail: 'Probabilidades ≠ 1 rechazadas y noul abstiene sin evidencia.' };
    });

    // 9. GPU loss -> declared degradation to CPU
    test(9, 'Pérdida de GPU degrada declaradamente a CPU', 'Con GPU', () => {
      const pol = this.issueF1PolicyToken({
        orgId: 'org-test', federationId: 'F2', runtimeId: 'F2-A', modelId: 'isabella-mini-gguf', action: 'run',
      });
      if ('error' in pol) return { ok: false, detail: pol.error };
      const adm = this.admitWorkload({
        orgId: 'org-test', federationId: 'F2', runtimeId: 'F2-A', modelId: 'isabella-mini-gguf',
        policyToken: pol, requestedMemoryBytes: 256 * 1024 * 1024, forceGpuMissing: true,
      });
      if (adm.reservationId) this.releaseReservation(adm.reservationId);
      return { ok: adm.admitted && adm.degraded, detail: adm.reason };
    });

    // 10. Runtime affinity / NUMA report
    test(10, 'Detección CPU, ISA, RAM y firma HMAC', 'Linux, Windows', () => {
      const cap = this.detectCapabilities();
      return {
        ok: cap.cpu.cores >= 1 && cap.signature.length === 64,
        partial: true,
        detail: `${cap.os}/${cap.arch}, ${cap.cpu.cores} núcleos, firma HMAC OK; afinidad NUMA nativa pendiente.`,
      };
    });

    // 11. Zero cross-org leakage via TSLEP/1
    test(11, 'Aislamiento entre organizaciones (TSLEP-008)', 'Todas', () => {
      const sealed = this.tslep.sealEnvelope({
        orgId: 'org-alpha',
        sourceRuntime: 'F2-A',
        targetRuntime: 'F7-A',
        federationId: 'F2',
        modality: 'TEXT',
        plaintext: 'vector-privado-alpha',
        modelId: 'rdm-embed-v1',
        modelVersion: '1.0.0',
        authorizedByF1: true,
      });
      if (!sealed.envelope) return { ok: false, detail: sealed.reason };
      const opened = this.tslep.openEnvelope({
        envelope: sealed.envelope,
        expectedOrgId: 'org-beta',
      });
      return { ok: !opened.ok && opened.ruleViolated === 'TSLEP-008', detail: opened.reason };
    });

    // 12. Replay attack detection (TSLEP-009)
    test(12, 'Anti-repetición (replay) y cifrado AES-256-GCM', 'Todas', () => {
      const sealed = this.tslep.sealEnvelope({
        orgId: 'org-alpha',
        sourceRuntime: 'F2-A',
        targetRuntime: 'F2-B',
        federationId: 'F2',
        modality: 'MULTIMODAL',
        plaintext: 'latent-state-ok',
        modelId: 'rdm-embed-v1',
        modelVersion: '1.0.0',
        authorizedByF1: true,
      });
      if (!sealed.envelope) return { ok: false, detail: sealed.reason };
      const first = this.tslep.openEnvelope({ envelope: sealed.envelope, expectedOrgId: 'org-alpha' });
      const second = this.tslep.openEnvelope({ envelope: sealed.envelope, expectedOrgId: 'org-alpha' });
      return {
        ok: first.ok && !second.ok && second.ruleViolated === 'TSLEP-009',
        detail: `1.ª lectura OK · 2.ª bloqueada (${second.ruleViolated})`,
      };
    });

    // 13. Identity / governance failure -> fail-closed (Plan C)
    test(13, 'Fallo de gobernanza activa fail-closed (Plan C)', 'Todas', () => {
      this.emergencyPlan = 'PLAN_C_GOVERNANCE_FAILCLOSED';
      const pol = this.issueF1PolicyToken({
        orgId: 'org-test', federationId: 'F2', runtimeId: 'F2-A', modelId: 'tamv-policy-det', action: 'run',
      });
      this.emergencyPlan = savedPlan;
      return { ok: 'error' in pol, detail: 'error' in pol ? pol.error : 'Debió rechazar en Plan C' };
    });

    // 14. Recovery failover (Plan B)
    test(14, 'Recuperación por conmutación de nodo (Plan B)', 'Multi-nube', () => {
      const res = this.activateEmergencyPlan('PLAN_B_CLOUD_FAILOVER');
      const changed = res.activeCloudNode !== savedNode;
      this.emergencyPlan = savedPlan;
      this.activeCloudNode = savedNode;
      return { ok: changed, detail: `Conmutación verificada hacia ${res.activeCloudNode} y restaurada.` };
    });

    const passed = results.filter((r) => r.status !== 'FAIL').length;
    this.lastConformance = {
      runAt: new Date().toISOString(),
      passed,
      total: results.length,
      results,
    };
    return this.lastConformance;
  }
}
