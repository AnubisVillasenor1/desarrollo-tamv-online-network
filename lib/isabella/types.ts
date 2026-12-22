/**
 * Contratos de la capa cognitiva de Isabella Villaseñor AI (ISA-API v.GENESIS).
 *
 * Todo aquí es determinista y local: no hay llamadas a proveedores de modelos.
 * Las decisiones se calculan con reglas explícitas y cada salida declara su
 * evidencia, sus límites y su trazabilidad.
 */

export type DataClass =
  | "public"
  | "internal"
  | "personal"
  | "sensitive"
  | "territorial"
  | "health";

export type RiskLevel = "low" | "medium" | "high" | "critical";

export type TrustLevel = "primary" | "secondary" | "tertiary";

export type IntentKind =
  | "tourism"
  | "governance"
  | "research"
  | "business"
  | "citizen";

export type RetentionPolicy = "permanent" | "long" | "rotating";

export interface SourceCitation {
  id: string;
  title: string;
  path?: string;
  url?: string;
  trustLevel: TrustLevel;
  verified: boolean;
}

export interface EvidenceRef {
  id: string;
  source: string;
  uri?: string;
  verified: boolean;
}

/* ------------------------------------------------------------------ */
/* ORION — arqueología cognitiva                                       */
/* ------------------------------------------------------------------ */

export interface CorpusDocument {
  id: string;
  title: string;
  /** Título del archivo completo; `title` es el de la sección cuando el corpus está troceado. */
  documentTitle?: string;
  path: string;
  text: string;
  tags?: string[];
  sectionLevel?: number;
  sha256?: string;
  verified: boolean;
}

export interface CorpusSourceManifestEntry {
  path: string;
  sha256: string;
  byteLength: number;
  tags: string[];
}

export interface Corpus {
  schemaVersion: number;
  semantics?: string;
  sourceManifest?: CorpusSourceManifestEntry[];
  generatedAt?: string;
  documents: CorpusDocument[];
}

export interface OrionArtifact {
  artifactId: string;
  title: string;
  summary: string;
  /** Encabezado de la sección citada, si el documento los tiene. */
  section?: string | null;
  source: string;
  score: number;
  verified: boolean;
}

export interface OrionRelation {
  from: string;
  to: string;
  sharedTerms: string[];
  strength: number;
}

export interface OrionGap {
  kind: "unmatched_terms" | "low_confidence" | "no_match";
  detail: string;
  terms: string[];
}

export interface OrionOutput {
  provenance: ReturnType<typeof import("./corpus-provenance.ts").retrievalEvidence>;
  query: string;
  artifacts: OrionArtifact[];
  relations: OrionRelation[];
  gaps: OrionGap[];
  searchedDocuments: number;
}

/* ------------------------------------------------------------------ */
/* SOPHIA — investigación y síntesis                                   */
/* ------------------------------------------------------------------ */

export interface ResearchSource extends SourceCitation {
  text: string;
}

export interface SophiaInput {
  request: string;
  sources: ResearchSource[];
  depthLevel: number;
  constraints?: {
    language?: string;
    maxSentences?: number;
    requireVerifiedSources?: boolean;
  };
}

export interface CitedSentence {
  text: string;
  citation: string;
  sourceId: string;
  score: number;
}

export interface SophiaOutput {
  synthesis: {
    summary: string;
    findings: CitedSentence[];
    interpretations: CitedSentence[];
    speculation: CitedSentence[];
    limitations: string[];
  };
  references: SourceCitation[];
  knowledgeGaps: Array<{ topic: string; reason: string }>;
  metrics: {
    citationDensity: number;
    trustScoreAvg: number;
    sentencesSelected: number;
    verifiedSources: number;
  };
}

/* ------------------------------------------------------------------ */
/* ARGUS — simulación de impacto                                       */
/* ------------------------------------------------------------------ */

export interface ImpactDimension {
  name: string;
  impact: number;
  probability: number;
  confidence: number;
}

export interface ArgusInput {
  title: string;
  description: string;
  assumptions: string[];
  dimensions: ImpactDimension[];
  horizon: "short" | "medium" | "long";
  reversible: boolean;
  constraints?: string[];
}

export interface ScenarioResult {
  name: "base" | "optimistic" | "adverse";
  factor: number;
  dimensions: Array<{ name: string; expected: number; low: number; high: number }>;
  aggregate: number;
}

export interface RiskItem {
  dimension: string;
  probability: number;
  severity: number;
  score: number;
  band: "low" | "medium" | "high" | "critical";
}

export interface ArgusOutput {
  scenarios: ScenarioResult[];
  riskProfile: {
    model: "heuristic-v1";
    items: RiskItem[];
    maxBand: RiskItem["band"];
  };
  recommendations: string[];
  assumptions: string[];
  limits: string[];
}

/* ------------------------------------------------------------------ */
/* MNEMOS — memoria civilizatoria                                      */
/* ------------------------------------------------------------------ */

export interface MemoryEvidence extends EvidenceRef {
  excerpt?: string;
}

export interface MemoryEvent {
  category: "patrimonio" | "politica_publica" | "innovacion" | "memoria_comunitaria";
  title: string;
  description: string;
  occurredAt: string;
  actor: string;
  place?: string;
  evidence: MemoryEvidence[];
  retention: RetentionPolicy;
  consent?: { required: boolean; granted: boolean; scope?: string };
  relatedIds?: string[];
}

export interface CanonicalMemoryEntry {
  recordId: string;
  category: MemoryEvent["category"];
  who: string;
  what: string;
  when: string;
  where: string;
  why: string;
  retention: RetentionPolicy;
  evidence: MemoryEvidence[];
  relatedIds: string[];
  hash: string;
  createdAt: string;
  reversible: true;
}

export interface TraceGraph {
  nodes: Array<{ id: string; kind: "record" | "evidence" | "related" }>;
  edges: Array<{ from: string; to: string; relation: string }>;
}

export interface MnemosOutput {
  recordId: string;
  canonicalEntry: CanonicalMemoryEntry;
  traceGraph: TraceGraph;
  durability: "process" | "msr-bookpi";
}

/* ------------------------------------------------------------------ */
/* LUMEN — gobernanza constitucional                                   */
/* ------------------------------------------------------------------ */

export interface ActionRequest {
  skillId: string;
  action: string;
  target: string;
  dataClasses: DataClass[];
  reversible: boolean;
  humanApproved: boolean;
  territorialImpact: "low" | "medium" | "high";
  riskLevel: RiskLevel;
  consentGranted?: boolean;
}

export interface PolicyContext {
  allowedSkills?: string[];
  forbiddenTargets?: string[];
  requireConsentFor?: DataClass[];
  blockIrreversibleWithoutHuman?: boolean;
}

export type GovernanceDecision =
  | "permit"
  | "restrict"
  | "block"
  | "escalate_human";

export interface GovernanceLogEntry {
  id: string;
  at: string;
  actionHash: string;
  decision: GovernanceDecision;
  policiesApplied: string[];
  rationale: string;
}

export interface LumenOutput {
  decision: GovernanceDecision;
  rationale: string;
  logEntry: GovernanceLogEntry;
  requiresHumanReview: boolean;
}

/* ------------------------------------------------------------------ */
/* Kernel avanzado                                                     */
/* ------------------------------------------------------------------ */

export interface NodeTelemetry {
  nodeId: string;
  latencyMs: number;
  errorRate: number;
  attackEvents: number;
  online: boolean;
  weight?: number;
}

export interface ResonanceOutput {
  state: "healthy" | "degraded" | "critical";
  frictionZones: string[];
  redirectPlan: Array<{ from: string; to: string; reason: string }>;
  observedNodes: number;
}

export interface TimeUpSnapshot {
  anchorId: string;
  capturedAt: string;
  state: Record<string, string | number | boolean | null>;
}

export interface TimeUpOutput {
  anchorId: string;
  changed: Array<{ key: string; before: unknown; after: unknown }>;
  unchanged: number;
  diffCount: number;
}

export interface HostilityEvent {
  id: string;
  kind: "block" | "censure" | "bias" | "attack" | "pressure";
  severity: number;
  description: string;
}

export interface AntifragileOutput {
  maturityScore: number;
  ethicalResponseModel: string[];
  adaptationNotes: string[];
}

export interface AestheticOutput {
  state: "calm" | "alert" | "strained";
  palette: { background: string; accent: string; text: string };
  tone: "institutional" | "cautionary" | "urgent";
}

export interface MeshNode {
  nodeId: string;
  capacity: number;
  online: boolean;
}

export interface MeshOutput {
  shardPlan: Array<{ replica: number; nodes: string[] }>;
  fusionReport: { online: number; offline: number; quorum: number; reachable: boolean };
}

/* ------------------------------------------------------------------ */
/* Orquestación                                                        */
/* ------------------------------------------------------------------ */

export interface WorkflowNode {
  id: string;
  agent: string;
  capability: string;
  dependsOn: string[];
  risk: RiskLevel;
}

export interface WorkflowPlan {
  layers: string[][];
  criticalPath: string[];
  cycles: string[];
  missingDependencies: Array<{ node: string; dependsOn: string }>;
  requiresHumanReview: boolean;
}

export interface IntentRoute {
  intent: IntentKind;
  skillId: string;
  decision: GovernanceDecision;
  requiresHumanReview: boolean;
  rationale: string;
}
