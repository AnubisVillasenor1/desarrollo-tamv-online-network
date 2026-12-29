import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalizeJson, sha256 } from './kernel.ts';

function sha256Bytes(bytes: Uint8Array): string {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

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

export type AirepOutcome =
  | 'ALLOWED'
  | 'PENDING_HUMAN'
  | 'DENIED'
  | 'QUARANTINE'
  | 'REVIEW_REQUIRED'
  | 'RECORDED';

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
  outcome: AirepOutcome;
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

export interface EvidencePersistedState {
  airepTraces: AirepTraceEntry[];
  baselineAibom: AibomManifest | null;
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

const DEFAULT_PERSIST_PATH = path.resolve(process.cwd(), '.tamv_evidence_state.json');

const RUNTIME_TRACKED_FILES: Array<{ relativePath: string; role: string }> = [
  { relativePath: 'server.ts', role: 'Servidor HTTP, rutas API y orquestación' },
  { relativePath: 'server/kernel.ts', role: 'Núcleo BookPI, redacción PII, MD-X4 y circuit breakers' },
  { relativePath: 'server/governanceEngine.ts', role: 'Contratos L0-L5, Dignity Policy, DID y FairSplit' },
  { relativePath: 'server/desarrolloBridge.ts', role: 'Claim Ledger v1, PAT, Quarantine Gate y MSR 0.3.0' },
  { relativePath: 'server/evidenceEngine.ts', role: 'Parches byte-level, AIREP/Tracekit y AIBoM' },
  { relativePath: 'server/haal.ts', role: 'HAAL V3.2 (aislamiento y planes de emergencia)' },
  { relativePath: 'server/tslep.ts', role: 'TSLEP/1 (envelopes latentes)' },
  { relativePath: 'server/trkiCrypto.ts', role: 'TRKI/SSAC (criptografía de control)' },
  { relativePath: 'package.json', role: 'Manifiesto de dependencias y scripts' },
];

const EVIDENCE_LADDER: EvidenceCapabilityRow[] = [
  {
    id: 'cap-byte-level',
    capability: 'Segmentación byte-level por entropía (UTF-8 → parches)',
    domain: 'IA Byte-Level',
    levels: {
      declarada: 'confirmed',
      documentada: 'confirmed',
      implementada: 'confirmed',
      probada: 'confirmed',
      desplegada: 'partial',
      verificada: 'missing',
    },
    sourceArtifacts: ['server/evidenceEngine.ts', 'tests/evidenceEngine.test.ts', 'src/components/EvidenceLabView.tsx'],
    limits: 'Implementa preprocesamiento y parches dinámicos deterministas; no entrena ni ejecuta un LLM byte-level nativo (BLT/Bolmo) en GPU local.',
    uncertaintyNote: 'Sin evidencia de inferencia neuronal byte-level barata en hardware modesto; solo análisis de entrada y huella SHA-256.',
    references: ['Pag24', 'Min25', 'Mal26', 'Tay21', 'Gig26', 'Gil15'],
  },
  {
    id: 'cap-separation',
    capability: 'Separación modelo proponente vs autorización externa (Isabella → Gobernanza / Quarantine)',
    domain: 'Seguridad de Agentes',
    levels: {
      declarada: 'confirmed',
      documentada: 'confirmed',
      implementada: 'confirmed',
      probada: 'confirmed',
      desplegada: 'partial',
      verificada: 'missing',
    },
    sourceArtifacts: ['server.ts', 'server/governanceEngine.ts', 'server/desarrolloBridge.ts', 'tests/governanceEngine.test.ts'],
    limits: 'Evalúa tuplas L2/L3 y cuarentena fail-closed antes de HITL; aún sin pruebas adversariales externas independientes.',
    uncertaintyNote: 'Los pesos del proveedor LLM externo no son auditables localmente.',
    references: ['Guo26', 'Nis23', 'Sou25', 'Gho26'],
  },
  {
    id: 'cap-airep',
    capability: 'Trazabilidad por decisión AIREP / Tracekit (Intención → Razón → Acción)',
    domain: 'Auditoría',
    levels: {
      declarada: 'confirmed',
      documentada: 'confirmed',
      implementada: 'confirmed',
      probada: 'confirmed',
      desplegada: 'partial',
      verificada: 'missing',
    },
    sourceArtifacts: ['server/evidenceEngine.ts', 'server/kernel.ts', 'tests/evidenceEngine.test.ts'],
    limits: 'Cadena SHA-256 local append-only en JSON; no usa anclaje público externo ni sellado de tiempo RFC 3161.',
    uncertaintyNote: 'Sin verificación por terceros ni almacenamiento WORM distribuido.',
    references: ['Aba26', 'Gho26', 'Dim25'],
  },
  {
    id: 'cap-aibom',
    capability: 'AIBoM y verificación de deriva ("lo que firmas ≠ lo que ejecutas")',
    domain: 'Cadena de Suministro',
    levels: {
      declarada: 'confirmed',
      documentada: 'confirmed',
      implementada: 'confirmed',
      probada: 'confirmed',
      desplegada: 'partial',
      verificada: 'missing',
    },
    sourceArtifacts: ['server/evidenceEngine.ts', 'package.json', 'tests/evidenceEngine.test.ts'],
    limits: 'Calcula SHA-256 sobre archivos fuente locales y detecta deriva frente a una línea base local; no firma con HSM ni incluye pesos de LLM.',
    uncertaintyNote: 'No reemplaza builds reproducibles verificados por terceros (SLSA / Sigstore).',
    references: ['Liu26b', 'Van26', 'Spo25', 'Mei25', 'Sou25', 'Fou23'],
  },
  {
    id: 'cap-msr-fairsplit',
    capability: 'Libro contable MSR 0.3.0 unificado con FairSplit 75/25 (fiat MXN)',
    domain: 'Economía Trazable',
    levels: {
      declarada: 'confirmed',
      documentada: 'confirmed',
      implementada: 'confirmed',
      probada: 'confirmed',
      desplegada: 'partial',
      verificada: 'missing',
    },
    sourceArtifacts: ['server/desarrolloBridge.ts', 'server/governanceEngine.ts', 'tests/desarrolloBridge.test.ts'],
    limits: 'Asientos balanceados de partida doble persistidos en JSON local; no procesa pagos bancarios ni SPEI reales.',
    uncertaintyNote: 'Sin auditoría contable ni regulatoria externa.',
    references: ['Mar26c', 'Bir16'],
  },
  {
    id: 'cap-hcu-3d',
    capability: 'Mapa 3D con 21 átomos e hiperaristas HCU',
    domain: 'Topología',
    levels: {
      declarada: 'confirmed',
      documentada: 'confirmed',
      implementada: 'confirmed',
      probada: 'partial',
      desplegada: 'partial',
      verificada: 'missing',
    },
    sourceArtifacts: ['src/data/desarrolloRepo/hcu-federation-model.json', 'src/components/topology3d/topologyData.ts'],
    limits: 'Los valores X/Y/Z e hiperaristas están etiquetados explícitamente como synthetic-provisional.',
    uncertaintyNote: 'No representa telemetría operativa ni causalidad empírica validada.',
    references: ['Puh22', 'Mun17'],
  },
  {
    id: 'cap-fed-learning',
    capability: 'Aprendizaje federado privado en nodos comunitarios',
    domain: 'IA Federada',
    levels: {
      declarada: 'confirmed',
      documentada: 'partial',
      implementada: 'missing',
      probada: 'missing',
      desplegada: 'missing',
      verificada: 'missing',
    },
    sourceArtifacts: ['docs/INTEGRACION-ANALISIS-PERFIL.md'],
    limits: 'En fase de diseño conceptual. No hay agregación federada ni privacidad diferencial en ejecución.',
    uncertaintyNote: 'Evidencia no localizada en el repositorio actual; no debe presentarse como capacidad operativa.',
    references: ['Mot21', 'Hu24', 'Liu22', 'Bla20', 'Ben22'],
  },
  {
    id: 'cap-sovereignty-impact',
    capability: 'Impacto comunitario y gobernanza participativa verificada',
    domain: 'Soberanía y Salud',
    levels: {
      declarada: 'confirmed',
      documentada: 'partial',
      implementada: 'partial',
      probada: 'missing',
      desplegada: 'missing',
      verificada: 'missing',
    },
    sourceArtifacts: ['src/components/RdmTosView.tsx', 'server/governanceEngine.ts'],
    limits: 'La herramienta local provee estructuras de registro; la adopción comunitaria y gobernanza cotidiana requieren evidencia de campo.',
    uncertaintyNote: 'Publicar código o misión no demuestra uso real ni inclusión (Bir16, Gon22, Lis19).',
    references: ['Gon22', 'Bir16', 'Lis19', 'Agu23', 'Mar26c', 'Lin22', 'Cha23'],
  },
];

const INTERDEPENDENCE_MATRIX: InterdependenceLayer[] = [
  {
    layer: 'Datos y registros',
    controlledLocally: 'BookPI, tuplas, EOCT, FairSplit, claims, MSR 0.3.0 y AIREP en JSON local con respaldo SHA-256.',
    externalDependencies: 'Respaldo opcional en Google Drive (OAuth controlado por el titular).',
    exitOption: 'Descarga inmediata en JSON unificado y CSV sin formato propietario.',
    honestAssessment: 'Control local alto en la sesión; requiere disciplina externa de copias off-site.',
  },
  {
    layer: 'Modelos e inferencia IA',
    controlledLocally: 'Preprocesamiento byte-level, redacción PII, prompt-injection guard y reglas L0-L5.',
    externalDependencies: 'API externa de LLM para redacción de propuestas Isabella.',
    exitOption: 'Interfaz desacoplada detrás de rutas servidor; sustituible por SLM cuantizado local (p. ej. vía servidor compatible).',
    honestAssessment: 'Interdependencia activa del proveedor de inferencia; no hay inferencia local autónoma todavía.',
  },
  {
    layer: 'Cómputo y despliegue',
    controlledLocally: 'Entorno Node/Vite reproducible mediante package.json y build local.',
    externalDependencies: 'Contenedor gestionado de alojamiento en la nube.',
    exitOption: 'Despliegue estándar con Node.js en servidor propio o VPS.',
    honestAssessment: 'Portabilidad razonable; falta evidencia de build reproducible firmado externamente.',
  },
  {
    layer: 'Identidad y llaves',
    controlledLocally: 'Par Ed25519 persistido localmente (.tamv_governance_key.pem, permisos 0600, excluido de respaldos).',
    externalDependencies: 'Ninguna CA externa ni OAuth obligatorio para el núcleo local.',
    exitOption: 'Exportación de huella pública SHA-256 y rotación local.',
    honestAssessment: 'Sin HSM ni recuperación multipartita institucional; concentración en un titular único.',
  },
  {
    layer: 'Cadena de suministro de software',
    controlledLocally: 'AIBoM local SHA-256, pruebas automatizadas unitarias e integración.',
    externalDependencies: 'Registro npm y paquetes open-source (React, Express, Three.js, etc.).',
    exitOption: 'Lockfile y auditoría de dependencias con manifiesto exportable.',
    honestAssessment: 'Riesgo moderado típico de proyectos pequeños; requiere monitoreo continuo de CVEs.',
  },
  {
    layer: 'Gobernanza y mantenimiento',
    controlledLocally: 'Reglas declaradas (GovernSpec, Dignity Policy, Quarantine fail-closed).',
    externalDependencies: 'Continuidad centrada en el mantenedor principal declarado.',
    exitOption: 'Documentación y pruebas automatizadas reducen fricción de onboarding.',
    honestAssessment: 'Concentración de conocimiento alta (bus factor = 1); gobernanza comunitaria aún por demostrar.',
  },
];

const LITERATURE_INDEX: LiteratureReference[] = [
  { key: 'Mal26', year: 2026, title: 'Parches de bytes frente a BPE en datos coincidentes', focus: 'Byte-level vs subword', howApplied: 'Justifica medir parches dinámicos frente a proxy subword sin asumir superioridad automática.' },
  { key: 'Guo26', year: 2026, title: 'Del contexto a la acción: seguridad para agentes de IA', focus: 'Seguridad agéntica', howApplied: 'Separa contexto/propuesta del modelo de la autorización y ejecución.' },
  { key: 'Kha26', year: 2026, title: 'Reducción de escala con modelos de lenguaje pequeños', focus: 'SLMs locales', howApplied: 'Anota límites de calidad/costo al considerar inferencia local.' },
  { key: 'Dim25', year: 2025, title: 'Sellado de tiempo para ciclo de vida de modelos', focus: 'Trazabilidad', howApplied: 'Cadena SHA-256 temporal en AIREP y BookPI (declarando ausencia de anclaje público).' },
  { key: 'Liu26b', year: 2026, title: 'Lo que firmas no es lo que ejecutas', focus: 'Cadena de suministro LLM', howApplied: 'Verificador de deriva AIBoM sobre hashes SHA-256 reales de los archivos ejecutados.' },
  { key: 'Aba26', year: 2026, title: 'AIREP: Evidencia por decisión en tiempo de ejecución', focus: 'Gobernanza runtime', howApplied: 'Esquema por decisión en airepTraces con intención, resumen, acción, tupla y hash.' },
  { key: 'Gho26', year: 2026, title: 'Tracekit: Auditoría a prueba de manipulaciones', focus: 'Auditoría de agentes', howApplied: 'Encadenamiento prevHash → hash con verificación y prueba de alteración.' },
  { key: 'Van26', year: 2026, title: 'AIBoMGen: Lista de materiales de IA', focus: 'AIBoM', howApplied: 'Manifiesto JSON tamv.aibom.v1 descargable con archivos, roles y dependencias.' },
  { key: 'Nis23', year: 2023, title: 'NIST AI RMF 1.0', focus: 'Gestión de riesgos IA', howApplied: 'Etiqueta explícitamente límites, controles e incertidumbres por capacidad.' },
  { key: 'Sou25', year: 2025, title: 'NIST SSDF v1.1', focus: 'Desarrollo seguro', howApplied: 'Pruebas automatizadas, verificación de entradas y separación de llaves privadas.' },
  { key: 'Lin22', year: 2022, title: 'Marco de salud de proyectos OSS (107 características)', focus: 'Salud sociotécnica', howApplied: 'Evalúa gobernanza, seguridad y mantenimiento sin reducirlo a estrellas/commits.' },
  { key: 'Mun17', year: 2017, title: 'Filtrado de repositorios y niveles de evidencia', focus: 'Evaluación empírica', howApplied: 'Escalera de 6 niveles sin inferir despliegue ni validación desde el código.' },
  { key: 'Mar26c', year: 2026, title: 'Soberanía digital e interdependencia gestionada', focus: 'América Latina', howApplied: 'Matriz por capas con opciones de salida en lugar de proclamar autarquía total.' },
  { key: 'Gon22', year: 2022, title: 'Soberanía tecnológica en colectivos latinoamericanos', focus: 'Contexto situado', howApplied: 'Separa licencia/código abierto de impacto comunitario e inclusión real.' },
  { key: 'Fou23', year: 2023, title: 'Alcance y límites de builds reproducibles', focus: 'Verificación', howApplied: 'Aclara que hashear archivos no prueba ausencia de defectos lógicos.' },
];

export function computeShannonEntropyBits(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  const counts = new Map<number, number>();
  for (const b of bytes) {
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  let entropy = 0;
  for (const c of counts.values()) {
    const p = c / bytes.length;
    entropy -= p * Math.log2(p);
  }
  return Number(entropy.toFixed(4));
}

function safeUtf8Preview(slice: Uint8Array): string {
  try {
    const decoded = new TextDecoder('utf-8', { fatal: false }).decode(slice);
    return decoded.replace(/[\r\n\t]+/g, ' ').slice(0, 32);
  } catch {
    return '';
  }
}

export function analyzeBytePatching(
  text: string,
  options?: { entropyThresholdBits?: number; maxPatchBytes?: number; windowBytes?: number }
): BytePatchAnalysis {
  const started = performance.now();
  const safeText = typeof text === 'string' ? text : '';
  const entropyThresholdBits = Math.min(6.5, Math.max(1.2, Number(options?.entropyThresholdBits ?? 2.65)));
  const maxPatchBytes = Math.min(32, Math.max(4, Math.round(Number(options?.maxPatchBytes ?? 12))));
  const windowBytes = Math.min(16, Math.max(4, Math.round(Number(options?.windowBytes ?? 6))));

  const rawBuffer = Buffer.from(safeText, 'utf8');
  const rawBytes = new Uint8Array(rawBuffer);
  const patches: BytePatch[] = [];

  if (rawBytes.length > 0) {
    let start = 0;
    let totalEntropy = 0;
    let peakEntropy = 0;

    for (let i = 0; i < rawBytes.length; i++) {
      const currentLen = i - start + 1;
      const winStart = Math.max(0, i - windowBytes + 1);
      const localEntropy = computeShannonEntropyBits(rawBytes.subarray(winStart, i + 1));
      const isLast = i === rawBytes.length - 1;
      const shouldSplitByEntropy = currentLen >= 3 && localEntropy >= entropyThresholdBits && (rawBytes[i] === 32 || rawBytes[i] === 10 || rawBytes[i] === 44 || rawBytes[i] === 46 || localEntropy >= entropyThresholdBits + 0.35);
      const shouldSplitByMax = currentLen >= maxPatchBytes;

      if (isLast || shouldSplitByEntropy || shouldSplitByMax) {
        const slice = rawBytes.subarray(start, i + 1);
        const patchEntropy = computeShannonEntropyBits(slice);
        totalEntropy += patchEntropy;
        if (patchEntropy > peakEntropy) peakEntropy = patchEntropy;
        const hexPreview = Array.from(slice.subarray(0, 8))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join(' ');
        patches.push({
          index: patches.length,
          startByte: start,
          endByte: i,
          byteLength: slice.length,
          entropyBits: patchEntropy,
          utf8Preview: safeUtf8Preview(slice),
          hexPreview: slice.length > 8 ? `${hexPreview} …` : hexPreview,
          splitReason: isLast ? 'end_of_stream' : shouldSplitByMax ? 'max_patch_bytes' : 'entropy_spike',
        });
        start = i + 1;
      }
    }

    const roundTrip = Buffer.concat(
      patches.map((p) => Buffer.from(rawBytes.subarray(p.startByte, p.endByte + 1)))
    ).toString('utf8');

    const estimatedSubwordTokens = safeText.trim()
      ? safeText
          .trim()
          .split(/\s+/)
          .reduce((acc, w) => acc + Math.max(1, Math.ceil(w.length / 4.2)), 0)
      : 0;

    const patchPlanSha256 = sha256(
      canonicalizeJson(patches.map((p) => [p.startByte, p.endByte, p.entropyBits]))
    );

    return {
      inputChars: safeText.length,
      inputBytes: rawBytes.length,
      entropyThresholdBits,
      maxPatchBytes,
      patchCount: patches.length,
      avgPatchBytes: Number((rawBytes.length / patches.length).toFixed(2)),
      meanEntropyBits: Number((totalEntropy / patches.length).toFixed(3)),
      peakEntropyBits: Number(peakEntropy.toFixed(3)),
      estimatedSubwordTokens,
      patchToSubwordRatio: estimatedSubwordTokens > 0 ? Number((patches.length / estimatedSubwordTokens).toFixed(2)) : 0,
      fixed4BytePatchCount: Math.ceil(rawBytes.length / 4),
      losslessRoundTrip: roundTrip === safeText,
      rawBytesSha256: sha256Bytes(rawBuffer),
      patchPlanSha256,
      patches: patches.slice(0, 64),
      architecturalNote:
        'Preprocesamiento byte-level determinista (sin vocabulario BPE) inspirado en BLT/Bolmo. No equivale a inferencia neuronal byte-level ni garantiza menor costo GPU.',
      latencyMs: Number((performance.now() - started).toFixed(2)),
    };
  }

  return {
    inputChars: 0,
    inputBytes: 0,
    entropyThresholdBits,
    maxPatchBytes,
    patchCount: 0,
    avgPatchBytes: 0,
    meanEntropyBits: 0,
    peakEntropyBits: 0,
    estimatedSubwordTokens: 0,
    patchToSubwordRatio: 0,
    fixed4BytePatchCount: 0,
    losslessRoundTrip: true,
    rawBytesSha256: sha256(''),
    patchPlanSha256: sha256('[]'),
    patches: [],
    architecturalNote:
      'Entrada vacía. El analizador byte-level opera sobre UTF-8 sin pérdida y ancla su huella SHA-256 en la cadena AIREP.',
    latencyMs: Number((performance.now() - started).toFixed(2)),
  };
}

function classifyDependency(name: string, section: 'dependencies' | 'devDependencies'): AibomDependency {
  if (section === 'devDependencies' || ['typescript', 'tsx', 'vite', '@vitejs/plugin-react'].includes(name)) {
    return {
      name,
      declaredVersion: '',
      category: 'dev-test',
      control: 'open-source-local',
      exitOption: 'Tooling estándar reemplazable (esbuild/node --test).',
    };
  }
  if (name === '@google/genai') {
    return {
      name,
      declaredVersion: '',
      category: 'ai-provider',
      control: 'proveedor-externo',
      exitOption: 'Aislado en server.ts; sustituible por endpoint local compatible o SLM cuantizado.',
    };
  }
  if (['react', 'react-dom', 'three', 'lucide-react', 'recharts', 'tailwindcss'].includes(name)) {
    return {
      name,
      declaredVersion: '',
      category: 'ui',
      control: 'open-source-local',
      exitOption: 'Bibliotecas MIT ejecutadas 100% en el navegador.',
    };
  }
  return {
    name,
    declaredVersion: '',
    category: 'runtime',
    control: 'open-source-local',
    exitOption: 'Código abierto estándar ejecutable en Node.js local.',
  };
}

function hashTraceBody(body: Omit<AirepTraceEntry, 'hash'>): string {
  return sha256(canonicalizeJson(body));
}

export class EvidenceEngine {
  private readonly persistPath: string;
  private readonly projectRoot: string;
  private data: EvidencePersistedState;

  constructor(options?: { persistPath?: string; projectRoot?: string }) {
    this.persistPath = options?.persistPath ?? DEFAULT_PERSIST_PATH;
    this.projectRoot = options?.projectRoot ?? process.cwd();
    this.data = this.load();
    if (this.data.airepTraces.length === 0) {
      this.recordDecisionTrace({
        proposer: 'sistema-local',
        authorizer: 'bookpi-kernel',
        executor: 'ninguno',
        intent: 'Inicialización de trazabilidad AIREP/Tracekit y separación de planos',
        reasoningSummary:
          'Se establece la regla arquitectónica: el modelo es un proponente no confiable; autorización y ejecución residen en HyperCore, Gobernanza L0-L5 y TOIP.',
        action: 'evidence:genesis',
        outcome: 'RECORDED',
        sourceTextForByteDigest: 'TAMV OS · AIREP genesis · proponente no confiable != ejecutor',
      });
    }
    if (!this.data.baselineAibom) {
      this.data.baselineAibom = this.generateAibom();
      this.save();
    }
  }

  private load(): EvidencePersistedState {
    try {
      if (fs.existsSync(this.persistPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as Partial<EvidencePersistedState>;
        if (Array.isArray(parsed.airepTraces)) {
          return {
            airepTraces: parsed.airepTraces,
            baselineAibom: parsed.baselineAibom ?? null,
          };
        }
      }
    } catch {
      // Fallback to fresh empty state
    }
    return {
      airepTraces: [],
      baselineAibom: null,
    };
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(this.persistPath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only test contexts
    }
  }

  recordDecisionTrace(input: {
    proposer: AirepTraceEntry['proposer'];
    authorizer: AirepTraceEntry['authorizer'];
    executor: AirepTraceEntry['executor'];
    intent: string;
    reasoningSummary: string;
    action: string;
    outcome: AirepOutcome;
    sourceTextForByteDigest?: string;
    tupleId?: string | null;
    quarantineVerdict?: string | null;
    referenceId?: string | null;
  }): AirepTraceEntry {
    const prevHash =
      this.data.airepTraces.length > 0
        ? this.data.airepTraces[this.data.airepTraces.length - 1].hash
        : '0'.repeat(64);
    const byteDigest = analyzeBytePatching(input.sourceTextForByteDigest ?? input.intent).rawBytesSha256;
    const body: Omit<AirepTraceEntry, 'hash'> = {
      index: this.data.airepTraces.length,
      traceId: `AIREP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      timestamp: new Date().toISOString(),
      proposer: input.proposer,
      authorizer: input.authorizer,
      executor: input.executor,
      intent: input.intent.slice(0, 280),
      reasoningSummary: input.reasoningSummary.slice(0, 420),
      action: input.action.slice(0, 120),
      outcome: input.outcome,
      bytePatchDigest: byteDigest,
      tupleId: input.tupleId ?? null,
      quarantineVerdict: input.quarantineVerdict ?? null,
      referenceId: input.referenceId ?? null,
      prevHash,
    };
    const entry: AirepTraceEntry = { ...body, hash: hashTraceBody(body) };
    this.data.airepTraces.push(entry);
    this.save();
    return entry;
  }

  verifyAirepChain(): {
    valid: boolean;
    checked: number;
    brokenAt: number | null;
    reason: string;
  } {
    let expectedPrev = '0'.repeat(64);
    for (let i = 0; i < this.data.airepTraces.length; i++) {
      const entry = this.data.airepTraces[i];
      if (entry.index !== i || entry.prevHash !== expectedPrev) {
        return {
          valid: false,
          checked: i + 1,
          brokenAt: i,
          reason: `Enlace prevHash roto en #${i} (${entry.traceId}).`,
        };
      }
      const { hash, ...body } = entry;
      const recomputed = hashTraceBody(body);
      if (recomputed !== hash) {
        return {
          valid: false,
          checked: i + 1,
          brokenAt: i,
          reason: `Hash SHA-256 alterado en #${i} (${entry.traceId}).`,
        };
      }
      expectedPrev = hash;
    }
    return {
      valid: true,
      checked: this.data.airepTraces.length,
      brokenAt: null,
      reason: `Cadena AIREP/Tracekit íntegra: ${this.data.airepTraces.length} decisiones verificadas con SHA-256.`,
    };
  }

  generateAibom(): AibomManifest {
    const files: AibomFileDigest[] = [];
    const missingFiles: string[] = [];

    for (const item of RUNTIME_TRACKED_FILES) {
      const abs = path.resolve(this.projectRoot, item.relativePath);
      if (fs.existsSync(abs)) {
        const buf = fs.readFileSync(abs);
        files.push({
          relativePath: item.relativePath,
          role: item.role,
          sizeBytes: buf.byteLength,
          sha256: sha256Bytes(buf),
          exists: true,
        });
      } else {
        missingFiles.push(item.relativePath);
        files.push({
          relativePath: item.relativePath,
          role: item.role,
          sizeBytes: 0,
          sha256: '',
          exists: false,
        });
      }
    }

    const dependencies: AibomDependency[] = [];
    const pkgPath = path.resolve(this.projectRoot, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
          dependencies?: Record<string, string>;
          devDependencies?: Record<string, string>;
        };
        for (const [name, version] of Object.entries(pkg.dependencies ?? {})) {
          dependencies.push({ ...classifyDependency(name, 'dependencies'), declaredVersion: version });
        }
        for (const [name, version] of Object.entries(pkg.devDependencies ?? {})) {
          dependencies.push({ ...classifyDependency(name, 'devDependencies'), declaredVersion: version });
        }
      } catch {
        // Ignore malformed package.json in synthetic tests
      }
    }

    const core = {
      schema: 'tamv.aibom.v1' as const,
      runtimeModelPolicy: {
        untrustedProposer: true as const,
        externalAuthorizationRequired: true as const,
        executionOutsideModel: true as const,
        localByteLevelPrecheck: true as const,
        notes: 'Los hashes cubren el código fuente ejecutado localmente y dependencias declaradas; no cubren pesos remotos del proveedor LLM.',
      },
      files,
      dependencies,
      missingFiles,
    };

    const manifestSha256 = sha256(canonicalizeJson(core));
    return {
      ...core,
      generatedAt: new Date().toISOString(),
      manifestSha256,
    };
  }

  pinBaselineAibom(): AibomManifest {
    const manifest = this.generateAibom();
    this.data.baselineAibom = manifest;
    this.save();
    return manifest;
  }

  verifyAibomDrift(current?: AibomManifest): AibomDriftReport {
    const nowManifest = current ?? this.generateAibom();
    const baseline = this.data.baselineAibom;
    if (!baseline) {
      return {
        checkedAt: new Date().toISOString(),
        hasBaseline: false,
        baselineGeneratedAt: null,
        baselineManifestSha256: null,
        currentManifestSha256: nowManifest.manifestSha256,
        status: 'NO_BASELINE',
        changedFiles: [],
      };
    }

    const baseMap = new Map(baseline.files.map((f) => [f.relativePath, f.sha256]));
    const currMap = new Map(nowManifest.files.map((f) => [f.relativePath, f.sha256]));
    const allPaths = new Set([...baseMap.keys(), ...currMap.keys()]);
    const changedFiles: AibomDriftReport['changedFiles'] = [];

    for (const rel of allPaths) {
      const b = baseMap.get(rel) ?? null;
      const c = currMap.get(rel) ?? null;
      if (b === null && c !== null) {
        changedFiles.push({ relativePath: rel, baselineSha256: null, currentSha256: c, change: 'added' });
      } else if (b !== null && c === null) {
        changedFiles.push({ relativePath: rel, baselineSha256: b, currentSha256: null, change: 'removed' });
      } else if (b !== c) {
        changedFiles.push({ relativePath: rel, baselineSha256: b, currentSha256: c, change: 'modified' });
      }
    }

    return {
      checkedAt: new Date().toISOString(),
      hasBaseline: true,
      baselineGeneratedAt: baseline.generatedAt,
      baselineManifestSha256: baseline.manifestSha256,
      currentManifestSha256: nowManifest.manifestSha256,
      status: changedFiles.length === 0 && baseline.manifestSha256 === nowManifest.manifestSha256 ? 'MATCH' : 'DRIFT_DETECTED',
      changedFiles,
    };
  }

  exportRawState(): EvidencePersistedState {
    return structuredClone(this.data);
  }

  restoreRawState(raw: unknown): { ok: true } | { ok: false; error: string } {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Sección "evidence" inválida en el respaldo.' };
    }
    const obj = raw as Partial<EvidencePersistedState>;
    if (!Array.isArray(obj.airepTraces)) {
      return { ok: false, error: 'Sección "evidence.airepTraces" debe ser un arreglo.' };
    }
    this.data = {
      airepTraces: structuredClone(obj.airepTraces),
      baselineAibom: obj.baselineAibom ? structuredClone(obj.baselineAibom) : null,
    };
    this.save();
    return { ok: true };
  }

  getSnapshot(): EvidenceSnapshot {
    const currentAibom = this.generateAibom();
    return {
      airepTraces: [...this.data.airepTraces].reverse(),
      airepIntegrity: this.verifyAirepChain(),
      currentAibom,
      aibomDrift: this.verifyAibomDrift(currentAibom),
      evidenceLadder: EVIDENCE_LADDER,
      interdependenceMatrix: INTERDEPENDENCE_MATRIX,
      literatureIndex: LITERATURE_INDEX,
      modelSeparationContract: {
        roleOfModel: 'Isabella IA (proponente no confiable): redacta borradores y resúmenes sobre texto redactado.',
        roleOfHyperCore: 'HyperCore / Gobernanza L0-L5: evalúa contratos, Dignity Policy, Quarantine Gate y genera tuplas firmadas.',
        roleOfHaal: 'HAAL V3.2: controla aislamiento, circuitos y contención antes de ejecutar efectos secundarios.',
        roleOfToip: 'TOIP / BookPI / AIREP / MSR: encadena recibos, huellas byte-level y asientos contables verificables.',
        honestyCaveat:
          'Esta separación está implementada localmente; no existe validación externa independiente de una integración total en producción ni inferencia byte-level neuronal nativa en hardware modesto.',
      },
    };
  }
}
