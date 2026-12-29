import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalizeJson } from './kernel.ts';

export type ObsDecision = 'ALLOW' | 'DENY' | 'NOT_EVALUATED';

export type ObsSeverity = 'INFO' | 'WARN' | 'CRITICAL';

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
  severity: ObsSeverity;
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

export interface TimeUpAlert {
  alertId: string;
  severity: 'WARN' | 'CRITICAL';
  title: string;
  detail: string;
  targetEmailEnvRef: string;
  targetEmailConfigured: 'tamvonlinenetwork@outlook.es';
  triggeredAt: string;
}

export interface GenesisLayer {
  level: string;
  artifact: string;
  authority: string;
  description: string;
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
  category: 'KEM' | 'Firma stateless' | 'Firma stateful' | 'Guía KEM' | 'Guía migración' | 'Cripto clásica activa';
  operationalStatus: 'active_local' | 'specified_planned';
  notes: string;
}

export interface ReconciliationRow {
  dimension: string;
  reportedValue: string;
  verifiedLocalValue: string;
  status: 'aligned' | 'discrepancy' | 'pending_external';
  note: string;
}

export interface ObservabilityRawState {
  schema: 'tamv.obs-store.v2';
  events: ObsEvent[];
  fairSplitIntegrityViolations: number;
}

export interface ObservabilitySnapshot {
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
  activeAlerts: TimeUpAlert[];
  recentEvents: ObsEvent[];
  genesis: {
    version: '4.0';
    hierarchy: GenesisLayer[];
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
    reconciliationTable: ReconciliationRow[];
  };
  zoneBridge: Array<{
    zone: string;
    label: string;
    policy: string;
    examples: string;
  }>;
  artifacts: Array<{
    path: string;
    role: string;
    securityNote: string;
  }>;
}

const DEFAULT_STATE_PATH = path.resolve(process.cwd(), '.tamv_obs_state.json');
const DEFAULT_KEY_PATH = path.resolve(process.cwd(), '.tamv_obs_key.pem');
const MAX_EVENTS = 500;

const SENSITIVE_KEY_RE = /(password|passwd|secret|token|apikey|api_key|authorization|privatekey|private_key|cookie|credential)/i;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function redactSensitiveValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (typeof value === 'string') {
    return value
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
      .replace(/[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d/g, '[CURP_REDACTED]')
      .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[API_KEY_REDACTED]')
      .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[PRIVATE_KEY_REDACTED]');
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactSensitiveValue(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED]' : redactSensitiveValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

function loadOrCreateKeyPair(keyPath: string) {
  if (fs.existsSync(keyPath)) {
    const privateKeyPem = fs.readFileSync(keyPath, 'utf8');
    const publicKeyPem = crypto
      .createPublicKey(crypto.createPrivateKey(privateKeyPem))
      .export({ type: 'spki', format: 'pem' }) as string;
    return { privateKeyPem, publicKeyPem, fingerprintSha256: sha256Hex(publicKeyPem) };
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }) as string;
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
  try {
    fs.mkdirSync(path.dirname(keyPath), { recursive: true });
    fs.writeFileSync(keyPath, privateKeyPem, { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Non-fatal in read-only env
  }
  return { privateKeyPem, publicKeyPem, fingerprintSha256: sha256Hex(publicKeyPem) };
}

export const GENESIS_HIERARCHY: GenesisLayer[] = [
  { level: 'L0', artifact: 'AGENTS.md', authority: 'Suprema operativa', description: 'Reglas de seguridad, verdad epistémica y límites de ejecución.' },
  { level: 'L1', artifact: 'constitution/', authority: 'Constitucional', description: 'Principio PNSAO, soberanía de datos y separación proponente ≠ autorizador.' },
  { level: 'L2', artifact: 'genesis/policies/crown-policy.yaml', authority: 'Política CROWN', description: 'Reglas default-deny fail-closed; ningún override puede ser más permisivo.' },
  { level: 'L3', artifact: 'contracts/', authority: 'Contractual', description: 'Esquemas BookPI, TOIP-RPR 0.4, TAMV-OBS v2 y FairSplit 75/25.' },
  { level: 'L4', artifact: 'genesis/registry/agents.yaml', authority: 'Registro canónico', description: 'Identidad y capacidades explícitas de cada agente y adaptador.' },
  { level: 'L5', artifact: '.agents/skills/', authority: 'Habilidades', description: 'Superficies acotadas de operación bajo autorización L2.' },
  { level: 'L6', artifact: 'adapters/', authority: 'Adaptadores', description: 'Conectores externos opcionales sujetos a circuit breaker y allowExternal.' },
  { level: 'L7', artifact: 'runtime/', authority: 'Ejecución local', description: 'Servicios Express, motores locales y estado JSON persistente.' },
  { level: 'L8', artifact: 'evidence/', authority: 'Evidencia', description: 'BookPI, AIREP/Tracekit, AIBoM, pruebas Merkle y telemetría OBS.' },
];

export const DEFAULT_GENESIS_AGENTS: GenesisAgentEntry[] = [
  {
    agentId: 'isabella-omega',
    name: 'Isabella Foundational Ω',
    role: 'Proponente / Orquestador agnóstico',
    layer: 'L6',
    defaults: {
      execution: 'deny',
      external_network: 'deny',
      filesystem_write: 'deny',
      production_deployment: 'deny',
      credential_access: 'deny',
    },
    overrides: [],
  },
  {
    agentId: 'hypercore-gov',
    name: 'HyperCore / Gobernanza CROWN',
    role: 'Autorizador de tuplas y cuarentena',
    layer: 'L2',
    defaults: {
      execution: 'deny',
      external_network: 'deny',
      filesystem_write: 'deny',
      production_deployment: 'deny',
      credential_access: 'deny',
    },
    overrides: [],
  },
  {
    agentId: 'tamv-obs-core',
    name: 'TAMV OBS CORE Ω 2.0',
    role: 'Telemetría nativa RED/SLO y alertas',
    layer: 'L8',
    defaults: {
      execution: 'deny',
      external_network: 'deny',
      filesystem_write: 'deny',
      production_deployment: 'deny',
      credential_access: 'deny',
    },
    overrides: [],
  },
  {
    agentId: 'toip-rpr-engine',
    name: 'TOIP-RPR 0.4',
    role: 'Procedencia, hashes y pruebas Merkle locales',
    layer: 'L8',
    defaults: {
      execution: 'deny',
      external_network: 'deny',
      filesystem_write: 'deny',
      production_deployment: 'deny',
      credential_access: 'deny',
    },
    overrides: [],
  },
];

export function detectGenesisPolicyConflicts(agents: GenesisAgentEntry[]): PolicyConflictReport {
  const conflicts: PolicyConflictReport['conflicts'] = [];
  for (const agent of agents) {
    const capKeys = Object.keys(agent.defaults) as Array<keyof GenesisAgentEntry['defaults']>;
    for (const cap of capKeys) {
      const matching = agent.overrides.filter((o) => o.capability === cap);
      const allows = matching.filter((o) => o.effect === 'allow');
      if (agent.defaults[cap] === 'deny' && allows.length > 0) {
        conflicts.push({
          agentId: agent.agentId,
          capability: cap,
          sources: ['crown-policy:default-deny', ...allows.map((a) => a.source)],
          resolution: 'DENY_FAIL_CLOSED',
          reason:
            `Conflicto detectado: la política base niega "${cap}" y un override intenta permitirlo. ` +
            'Por regla fail-closed Genesis v4 se conserva DENY.',
        });
      } else if (matching.some((m) => m.effect === 'allow') && matching.some((m) => m.effect === 'deny')) {
        conflicts.push({
          agentId: agent.agentId,
          capability: cap,
          sources: matching.map((m) => m.source),
          resolution: 'DENY_FAIL_CLOSED',
          reason: `Overrides contradictorios sobre "${cap}". Se aplica la regla más restrictiva (DENY).`,
        });
      }
    }
  }
  return {
    hasConflicts: conflicts.length > 0,
    failClosedAction: 'DENY_CONFLICTING_CAPABILITY',
    conflicts,
  };
}

export const PQC_READINESS_MATRIX: PqcReadinessEntry[] = [
  {
    standard: 'Ed25519 + SHA-256/SHA-512 + HMAC',
    algorithm: 'Criptografía clásica moderna',
    category: 'Cripto clásica activa',
    operationalStatus: 'active_local',
    notes: 'Implementada y verificada localmente en BookPI, Gobernanza, TOIP-RPR y OBS.',
  },
  {
    standard: 'NIST FIPS 203',
    algorithm: 'ML-KEM-768 / ML-KEM-1024',
    category: 'KEM',
    operationalStatus: 'specified_planned',
    notes: 'Solo especificado para hoja de ruta. NO implementado operacionalmente en este runtime Node.',
  },
  {
    standard: 'NIST FIPS 204',
    algorithm: 'ML-DSA-65 / ML-DSA-87',
    category: 'Firma stateless',
    operationalStatus: 'specified_planned',
    notes: 'Objetivo futuro de firma híbrida junto con Ed25519. Pendiente de librería auditada.',
  },
  {
    standard: 'NIST FIPS 205',
    algorithm: 'SLH-DSA (stateless)',
    category: 'Firma stateless',
    operationalStatus: 'specified_planned',
    notes: 'Firma basada en hash SIN estado. No confundir con esquemas con estado (SP 800-208).',
  },
  {
    standard: 'NIST SP 800-208',
    algorithm: 'XMSS / LMS (stateful)',
    category: 'Firma stateful',
    operationalStatus: 'specified_planned',
    notes: 'Advertencia operativa: requiere gestión estricta de estado de índice de un solo uso.',
  },
  {
    standard: 'NIST SP 800-227',
    algorithm: 'Recomendaciones KEM',
    category: 'Guía KEM',
    operationalStatus: 'specified_planned',
    notes: 'Referencia normativa para futura encapsulación híbrida de llaves.',
  },
  {
    standard: 'NIST IR 8547',
    algorithm: 'Transición a PQC',
    category: 'Guía migración',
    operationalStatus: 'specified_planned',
    notes: 'Hoja de ruta de migración gradual desde algoritmos vulnerables a computación cuántica.',
  },
];

export const RECONCILIATION_TABLE: ReconciliationRow[] = [
  {
    dimension: 'Instantánea de repositorio (README)',
    reportedValue: 'Commits citados 633a340 y b69514e',
    verifiedLocalValue: 'No sincronizado con git remoto desde este sandbox',
    status: 'pending_external',
    note: 'Las referencias de commit provienen de los documentos aportados por el usuario.',
  },
  {
    dimension: 'Conteo de módulos / átomos',
    reportedValue: '26 reportados vs 25/38 en otras revisiones',
    verifiedLocalValue: '21 átomos HCU sintético-provisionales en mapa 3D',
    status: 'discrepancy',
    note: 'Se mantienen columnas separadas hasta conciliar el inventario canónico externo.',
  },
  {
    dimension: 'Madurez declarada vs compuertas',
    reportedValue: '65/100 declarado · 0/8 gates externos verificados',
    verifiedLocalValue: 'Pruebas unitarias locales verdes; 0 auditorías externas',
    status: 'aligned',
    note: 'No se afirma despliegue productivo ni certificación de terceros.',
  },
  {
    dimension: 'Relación entre cuentas GitHub',
    reportedValue: 'OsoPanda1 vs AnubisVillasenor1',
    verifiedLocalValue: 'Posible fork/migración sin confirmar formalmente',
    status: 'pending_external',
    note: 'Requiere verificación directa de metadatos en GitHub.',
  },
  {
    dimension: 'Licenciamiento',
    reportedValue: 'CC BY 4.0 (investigación) vs uso comercial',
    verifiedLocalValue: 'Caveat explícito en metadatos TOIP-RPR',
    status: 'aligned',
    note: 'El código de software debe regirse por licencia explícita distinta a CC BY 4.0.',
  },
  {
    dimension: 'PQC (ML-KEM / ML-DSA / SLH-DSA)',
    reportedValue: 'Especificado en hoja de ruta',
    verifiedLocalValue: 'No operativo aún; Ed25519/SHA-256/SHA-512 activos',
    status: 'aligned',
    note: 'Cumplimiento estricto de honestidad epistémica NIST.',
  },
];

export const ZONE_BRIDGE = [
  {
    zone: 'Zona A · Roja',
    label: 'Cuarentena estricta',
    policy: 'Bloqueo de ejecución e importación automática; revisión humana obligatoria.',
    examples: 'Scripts no auditados, prompts sospechosos o dependencias sin hash.',
  },
  {
    zone: 'Zona B · Ámbar',
    label: 'RAG de solo lectura',
    policy: 'Datos encapsulados como no confiables (nunca instrucciones).',
    examples: 'Literatura técnica, notas de investigación y repos permitidos de referencia.',
  },
  {
    zone: 'Zona C · Laboratorio',
    label: 'Pruebas aisladas',
    policy: 'Experimentos locales reproducibles sin red externa ni credenciales.',
    examples: 'Análisis de parches byte-level, diffs semánticos TOIP y vectores PAT.',
  },
  {
    zone: 'Zona D · Verde',
    label: 'Núcleo gobernado',
    policy: 'Solo contratos aprobados, firmados y trazables (sin repos de ruido como QuantumultX).',
    examples: 'BookPI, HyperCore/Gobernanza, FairSplit/MSR 0.3.0 y TOIP-RPR 0.4.',
  },
];

export const OBS_ARTIFACTS_CATALOG = [
  { path: 'tamv-obs-core/docker-compose.yml', role: 'Stack LGTM reproducible (OTel, Loki, Tempo, Prometheus, Alertmanager, Grafana)', securityNote: 'Puertos enlazados a 127.0.0.1; sin contraseñas por defecto.' },
  { path: 'tamv-obs-core/config/otel-collector.yaml', role: 'Colector OpenTelemetry', securityNote: 'Usa exportador otlphttp hacia Loki (sin exportador loki obsoleto).' },
  { path: 'tamv-obs-core/config/alertmanager.yaml', role: 'Enrutamiento TIME_UP hacia tamvonlinenetwork@outlook.es', securityNote: 'Credenciales SMTP vía variables de entorno sin secretos.' },
  { path: 'tamv-obs-core/contracts/tamv-obs-schema.json', role: 'Contrato TAMV-OBS v2', securityNote: 'Incluye explícitamente decision: NOT_EVALUATED.' },
  { path: 'tamv-obs-core/contracts/tamv-sre-slos.yaml', role: 'SLOs SRE (disponibilidad 99.9%, latencia 250ms, error 0.5%, split 100%)', securityNote: 'Métricas verificables y alertas por presupuesto de error.' },
  { path: 'tamv-obs-core/sdk/ts/tamv-obs.ts', role: 'SDK TypeScript para eventos TAMV-OBS v2', securityNote: 'Redacción previa y sin inferir ALLOW cuando no hubo evaluación.' },
  { path: 'tamv-obs-core/sdk/python/tamv_obs.py', role: 'SDK Python para eventos TAMV-OBS v2', securityNote: 'Mismo contrato de seguridad fail-closed.' },
  { path: 'genesis/registry/agents.yaml', role: 'Registro canónico de agentes Genesis v4', securityNote: 'Todos los permisos por defecto en deny.' },
  { path: 'genesis/policies/crown-policy.yaml', role: 'Política jerárquica CROWN L2', securityNote: 'Resolución fail-closed ante conflictos.' },
];

export class ObservabilityEngine {
  private readonly persistPath: string;
  private readonly keyPair: { privateKeyPem: string; publicKeyPem: string; fingerprintSha256: string };
  private state: ObservabilityRawState;

  constructor(options?: { persistPath?: string; keyPath?: string }) {
    this.persistPath = options?.persistPath ?? DEFAULT_STATE_PATH;
    this.keyPair = loadOrCreateKeyPair(options?.keyPath ?? DEFAULT_KEY_PATH);
    this.state = this.loadState();
  }

  private loadState(): ObservabilityRawState {
    if (fs.existsSync(this.persistPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.persistPath, 'utf8')) as ObservabilityRawState;
        if (parsed && parsed.schema === 'tamv.obs-store.v2' && Array.isArray(parsed.events)) {
          return {
            schema: 'tamv.obs-store.v2',
            events: parsed.events.slice(0, MAX_EVENTS),
            fairSplitIntegrityViolations: Number(parsed.fairSplitIntegrityViolations ?? 0),
          };
        }
      } catch {
        // Fallback to fresh store
      }
    }
    return {
      schema: 'tamv.obs-store.v2',
      events: [],
      fairSplitIntegrityViolations: 0,
    };
  }

  private saveState() {
    try {
      fs.mkdirSync(path.dirname(this.persistPath), { recursive: true });
      fs.writeFileSync(this.persistPath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Non-fatal in constrained envs
    }
  }

  private signCore(core: Omit<ObsEvent, 'integrity'>): ObsEvent['integrity'] {
    const canonical = canonicalizeJson(core);
    const digest = sha256Hex(canonical);
    const sig = crypto
      .sign(null, Buffer.from(canonical, 'utf8'), crypto.createPrivateKey(this.keyPair.privateKeyPem))
      .toString('base64');
    return {
      sha256: digest,
      keyFingerprintSha256: this.keyPair.fingerprintSha256,
      signatureEd25519Base64: sig,
    };
  }

  public ingestEvent(input: {
    federation?: string;
    service: string;
    operation: string;
    method?: string;
    statusCode?: number;
    latencyMs: number;
    severity?: ObsSeverity;
    payload?: Record<string, unknown>;
    governance?: {
      decision?: ObsDecision;
      authorizationVerified?: boolean;
      policyRef?: string | null;
    };
    timestamp?: string;
  }, persist = true): ObsEvent {
    // Enforce Observability != Authorization strictly
    const decision: ObsDecision =
      input.governance?.authorizationVerified === true &&
      (input.governance.decision === 'ALLOW' || input.governance.decision === 'DENY')
        ? input.governance.decision
        : 'NOT_EVALUATED';

    const authorizationVerified = decision !== 'NOT_EVALUATED';
    const statusCode = input.statusCode;
    const severity: ObsSeverity =
      input.severity ??
      (statusCode && statusCode >= 500
        ? 'CRITICAL'
        : decision === 'DENY' || (statusCode && statusCode >= 400)
          ? 'WARN'
          : 'INFO');

    const core: Omit<ObsEvent, 'integrity'> = {
      eventId: `OBS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      schema: 'tamv.obs.v2',
      timestamp: input.timestamp ?? new Date().toISOString(),
      federation: String(input.federation ?? 'F6'),
      service: String(input.service).slice(0, 80),
      operation: String(input.operation).slice(0, 120),
      method: input.method,
      statusCode,
      latencyMs: Math.max(0, Number(input.latencyMs.toFixed(2))),
      severity,
      payloadRedacted: redactSensitiveValue(input.payload ?? {}) as Record<string, unknown>,
      governance: {
        decision,
        authorizationVerified,
        policyRef: authorizationVerified ? input.governance?.policyRef ?? null : null,
      },
    };

    const event: ObsEvent = {
      ...core,
      integrity: this.signCore(core),
    };

    this.state.events.unshift(event);
    if (this.state.events.length > MAX_EVENTS) {
      this.state.events.length = MAX_EVENTS;
    }
    if (persist) this.saveState();
    return event;
  }

  public verifyObsEvent(event: ObsEvent): { valid: boolean; sha256Match: boolean; signatureValid: boolean } {
    const { integrity, ...core } = event;
    const canonical = canonicalizeJson(core);
    const sha256Match = sha256Hex(canonical) === integrity.sha256;
    let signatureValid = false;
    if (integrity.keyFingerprintSha256 === this.keyPair.fingerprintSha256) {
      try {
        signatureValid = crypto.verify(
          null,
          Buffer.from(canonical, 'utf8'),
          crypto.createPublicKey(this.keyPair.publicKeyPem),
          Buffer.from(integrity.signatureEd25519Base64, 'base64')
        );
      } catch {
        signatureValid = false;
      }
    }
    return {
      valid: sha256Match && signatureValid,
      sha256Match,
      signatureValid,
    };
  }

  public pruneOlderThan(maxAgeMs: number): { removed: number; remaining: number } {
    const cutoff = Date.now() - Math.max(0, maxAgeMs);
    const before = this.state.events.length;
    this.state.events = this.state.events.filter((e) => {
      const ts = Date.parse(e.timestamp);
      return Number.isNaN(ts) || ts >= cutoff;
    });
    const removed = before - this.state.events.length;
    if (removed > 0) this.saveState();
    return { removed, remaining: this.state.events.length };
  }

  public recordFairSplitIntegrityCheck(balanced: boolean) {
    if (!balanced) {
      this.state.fairSplitIntegrityViolations += 1;
      this.saveState();
    }
  }

  public getSnapshot(customAgents?: GenesisAgentEntry[]): ObservabilitySnapshot {
    const events = this.state.events;
    const latencies = events.map((e) => e.latencyMs).sort((a, b) => a - b);
    const errorCount = events.filter(
      (e) => e.severity === 'CRITICAL' || (e.statusCode !== undefined && e.statusCode >= 500)
    ).length;
    const notEvaluatedCount = events.filter((e) => e.governance.decision === 'NOT_EVALUATED').length;
    const allowCount = events.filter((e) => e.governance.decision === 'ALLOW').length;
    const denyCount = events.filter((e) => e.governance.decision === 'DENY').length;

    const nowMs = Date.now();
    const recentMinute = events.filter((e) => nowMs - Date.parse(e.timestamp) <= 60_000).length;
    const errorRatioPct = events.length > 0 ? Number(((errorCount / events.length) * 100).toFixed(2)) : 0;
    const availabilityPct = Number((100 - errorRatioPct).toFixed(2));
    const p50LatencyMs = percentile(latencies, 50);
    const p95LatencyMs = percentile(latencies, 95);
    const p99LatencyMs = percentile(latencies, 99);
    const splitIntegrityPct = this.state.fairSplitIntegrityViolations === 0 ? 100 : 0;

    const slos: SloStatus[] = [
      {
        id: 'slo-federation-availability',
        name: 'Disponibilidad de Federación',
        targetLabel: '≥ 99.9%',
        currentValue: availabilityPct,
        targetValue: 99.9,
        unit: '%',
        passing: availabilityPct >= 99.9,
        note: 'Calculado sobre respuestas HTTP locales sin errores 5xx.',
      },
      {
        id: 'slo-policy-latency',
        name: 'Latencia de Política (p95)',
        targetLabel: '≤ 250 ms',
        currentValue: p95LatencyMs,
        targetValue: 250,
        unit: 'ms',
        passing: p95LatencyMs <= 250,
        note: 'Percentil 95 de los eventos observados localmente.',
      },
      {
        id: 'slo-error-rate',
        name: 'Tasa de Error DSP',
        targetLabel: '≤ 0.5%',
        currentValue: errorRatioPct,
        targetValue: 0.5,
        unit: '%',
        passing: errorRatioPct <= 0.5,
        note: 'Relación de eventos críticos/5xx sobre el total observado.',
      },
      {
        id: 'slo-split-integrity',
        name: 'Integridad FairSplit 75/25',
        targetLabel: '= 100%',
        currentValue: splitIntegrityPct,
        targetValue: 100,
        unit: '%',
        passing: splitIntegrityPct === 100,
        note: `Violaciones de invariante 75/25 detectadas: ${this.state.fairSplitIntegrityViolations}.`,
      },
    ];

    const activeAlerts: TimeUpAlert[] = [];
    for (const slo of slos) {
      if (!slo.passing) {
        activeAlerts.push({
          alertId: `TIMEUP-${slo.id}`,
          severity: slo.id === 'slo-split-integrity' ? 'CRITICAL' : 'WARN',
          title: `Alerta TIME_UP: ${slo.name}`,
          detail: `Valor actual ${slo.currentValue}${slo.unit} fuera de objetivo (${slo.targetLabel}).`,
          targetEmailEnvRef: '${TAMV_ALERT_EMAIL}',
          targetEmailConfigured: 'tamvonlinenetwork@outlook.es',
          triggeredAt: new Date().toISOString(),
        });
      }
    }

    const agents = customAgents ?? DEFAULT_GENESIS_AGENTS;
    const conflictReport = detectGenesisPolicyConflicts(agents);

    return {
      schema: 'tamv.obs-store.v2',
      observabilityNotAuthorizationRule: true,
      totalEvents: events.length,
      notEvaluatedCount,
      allowCount,
      denyCount,
      errorCount,
      redMetrics: {
        ratePerMinute: recentMinute,
        errorRatioPct,
        p50LatencyMs,
        p95LatencyMs,
        p99LatencyMs,
      },
      slos,
      activeAlerts,
      recentEvents: events.slice(0, 40),
      genesis: {
        version: '4.0',
        hierarchy: GENESIS_HIERARCHY,
        agents,
        conflictReport,
      },
      pqcReadiness: PQC_READINESS_MATRIX,
      academicCaseStudy: {
        frameworks: [
          'Fecher et al. (2021) — Infraestructura abierta y sostenibilidad de investigación',
          'Star & Ruhleder (1996) — Infraestructura como práctica relacional',
          'Rietveld & Schilling (2020) — Gobernanza de plataformas',
          'RSMM 1.0 (2026) — Modelo de madurez de software de investigación',
        ],
        licensingCaveat:
          'CC BY 4.0 aplica únicamente a documentación/investigación académica, no reemplaza una licencia de software para explotación comercial o distribución de código.',
        repoForkNote:
          'La relación entre OsoPanda1/desarrollo-tamv-online-network y AnubisVillasenor1/desarrollo-tamv-online-network permanece marcada como pendiente de verificación externa.',
        rdmPilotWorkflow: [
          '1. Registro primario en TOIP-RPR 0.4 con SHA-256 + SHA-512 + Ed25519',
          '2. Evaluación de propuesta vía Isabella Ω (default-deny) → Gobernanza / Cuarentena',
          '3. Validación humana HITL con recibo en BookPI y asiento FairSplit 75/25 en MSR 0.3.0',
          '4. Auditoría longitudinal con TAMV OBS CORE Ω 2.0 y respaldo JSON SHA-256',
        ],
        longitudinalDimensions: [
          'Integridad criptográfica continua (BookPI, TOIP, MSR, AIREP)',
          'Latencia de decisión p50/p95/p99',
          'Tasa de bloqueo fail-closed y cuarentena',
          'Trazabilidad de origen PNSAO y cobertura de referencias',
          'Sostenibilidad operativa (costo real vs ausencia de factura de API)',
          'Adopción comunitaria verificable en Real del Monte Digital Hub',
        ],
        reconciliationTable: RECONCILIATION_TABLE,
      },
      zoneBridge: ZONE_BRIDGE,
      artifacts: OBS_ARTIFACTS_CATALOG,
    };
  }

  public exportRawState(): ObservabilityRawState {
    return JSON.parse(JSON.stringify(this.state)) as ObservabilityRawState;
  }

  public restoreRawState(raw: unknown): { ok: boolean; error?: string } {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Sección "observability" inválida en el respaldo.' };
    }
    const o = raw as Partial<ObservabilityRawState>;
    if (o.schema !== 'tamv.obs-store.v2' || !Array.isArray(o.events)) {
      return { ok: false, error: 'Sección "observability" incompatible (se esperaba tamv.obs-store.v2).' };
    }
    this.state = {
      schema: 'tamv.obs-store.v2',
      events: o.events.slice(0, MAX_EVENTS),
      fairSplitIntegrityViolations: Number(o.fairSplitIntegrityViolations ?? 0),
    };
    this.saveState();
    return { ok: true };
  }
}
