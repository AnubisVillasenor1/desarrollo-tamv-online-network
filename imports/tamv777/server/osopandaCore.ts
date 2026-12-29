import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * OsoPanda1 Consolidated Core Subsystems
 * Real code ported & hardened from public repositories of github.com/OsoPanda1:
 *   1. litle-trust-fabric/src/lib/epistemic/filters.ts & types.ts  (8-dimension epistemic filter)
 *   2. litle-trust-fabric/src/lib/rate-limit.ts                    (sliding-window in-memory rate limiter)
 *   3. litle-trust-fabric/src/lib/security-headers.ts              (reference standalone CSP/headers)
 *   4. isabella-mexa-rh/src/lib/claim-radar/claim-radar.ts         (Claim Radar: retrieval ≠ proof)
 *   5. isabella-mexa-rh/src/lib/kill-switch/kill-switch.ts         (10-step Node Zero controlled recovery)
 *   6. isabella-mexa-rh/src/lib/sanitizer.ts                       (log/input secret redaction & path hygiene)
 *
 * Also computes an honest gap-analysis matrix across the 149 OsoPanda1 repos in tamvData.json,
 * explicitly excluding malware/RAT/scraping/userbot forks for security.
 */

// ═══════════════════════════════════════════════════════════════════════════
// 1. SANITIZER & PATH HYGIENE (from isabella-mexa-rh/src/lib/sanitizer.ts)
// ═══════════════════════════════════════════════════════════════════════════

const SENSITIVE_PATTERNS: RegExp[] = [
  /authorization\s*[:=]\s*bearer\s+[a-z0-9._~+/=-]+/gi,
  /bearer\s+[a-z0-9._~+/=-]+/gi,
  /authorization\s*[:=]\s*[^\s,}]+/gi,
  /(token|secret|password|api[_-]?key|cookie|session)\s*[:=]\s*[^\s,}]+/gi,
  /\b(ghp|gho|ghs|ghr|github_pat)_[a-zA-Z0-9_]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{20,}\b/g,
];

export function sanitizeString(input: unknown, maxLength = 500): string {
  if (typeof input !== 'string') return '';
  let clean = input.replace(/[\r\n\t\x00-\x1F\x7F]/g, ' ');
  for (const pattern of SENSITIVE_PATTERNS) {
    clean = clean.replace(pattern, '[REDACTED]');
  }
  return clean.trim().slice(0, maxLength);
}

export function sanitizePath(rawUrl: string | undefined): string {
  if (!rawUrl) return '/';
  try {
    const parsed = new URL(rawUrl, 'https://internal.local');
    return (
      parsed.pathname
        .replace(/\0/g, '')
        .replace(/\/{2,}/g, '/')
        .replace(/\.\./g, '')
        .slice(0, 512) || '/'
    );
  } catch {
    return '/invalid-path';
  }
}

export function isValidRepoName(name: string): boolean {
  return (
    typeof name === 'string' &&
    name.length >= 1 &&
    name.length <= 100 &&
    /^[a-zA-Z0-9._-]+$/.test(name) &&
    !name.includes('..')
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. RATE LIMITER (from litle-trust-fabric/src/lib/rate-limit.ts)
// ═══════════════════════════════════════════════════════════════════════════

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInMs: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  windowMs: 60_000,
  maxRequests: 60,
};

export function createRateLimiter(defaultConfig: Partial<RateLimitConfig> = {}) {
  const store = new Map<string, RateLimitEntry>();
  const baseCfg: RateLimitConfig = {
    windowMs: defaultConfig.windowMs ?? DEFAULT_RATE_LIMIT.windowMs,
    maxRequests: defaultConfig.maxRequests ?? DEFAULT_RATE_LIMIT.maxRequests,
  };
  let lastCleanup = Date.now();

  function cleanup(now: number) {
    if (now - lastCleanup < baseCfg.windowMs) return;
    lastCleanup = now;
    for (const [k, entry] of store) {
      if (now > entry.resetAt) store.delete(k);
    }
  }

  return {
    check(identifier: string, override?: Partial<RateLimitConfig>): RateLimitResult {
      const now = Date.now();
      cleanup(now);
      const cfg = {
        windowMs: override?.windowMs ?? baseCfg.windowMs,
        maxRequests: override?.maxRequests ?? baseCfg.maxRequests,
      };
      const existing = store.get(identifier);
      if (!existing || now > existing.resetAt) {
        store.set(identifier, { count: 1, resetAt: now + cfg.windowMs });
        return { allowed: true, remaining: Math.max(0, cfg.maxRequests - 1), resetInMs: cfg.windowMs };
      }
      existing.count += 1;
      const remaining = Math.max(0, cfg.maxRequests - existing.count);
      return {
        allowed: existing.count <= cfg.maxRequests,
        remaining,
        resetInMs: Math.max(0, existing.resetAt - now),
      };
    },
    size(): number {
      return store.size;
    },
  };
}

/**
 * Reference headers documented from litle-trust-fabric/src/lib/security-headers.ts.
 * NOTE: X-Frame-Options: DENY / frame-ancestors 'none' are intentionally NOT applied
 * globally inside the embedded preview iframe; they belong to standalone production deployments.
 */
export const STANDALONE_SECURITY_HEADERS_REFERENCE: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
};

// ═══════════════════════════════════════════════════════════════════════════
// 3. LITLE 8-DIMENSIONAL EPISTEMIC FILTER (from litle-trust-fabric)
// ═══════════════════════════════════════════════════════════════════════════

export type KnowledgeDomain =
  | 'technology'
  | 'sciences'
  | 'humanities'
  | 'culture'
  | 'politics'
  | 'economics'
  | 'finance'
  | 'education'
  | 'critical-thought'
  | 'mathematics'
  | 'physics'
  | 'biology'
  | 'medicine'
  | 'engineering'
  | 'philosophy';

export type EpistemicDimension =
  | 'methodological_rigor'
  | 'reproducibility'
  | 'citation_integrity'
  | 'peer_review_status'
  | 'data_transparency'
  | 'ai_provenance'
  | 'longevity_potential'
  | 'epistemological_novelty';

export type QualityScore = 0 | 1 | 2 | 3 | 4 | 5;
export type QualityTier = 'platinum' | 'gold' | 'silver' | 'bronze' | 'unrated';

export const DIMENSION_WEIGHTS: Record<EpistemicDimension, number> = {
  methodological_rigor: 0.20,
  reproducibility: 0.18,
  citation_integrity: 0.15,
  peer_review_status: 0.12,
  data_transparency: 0.12,
  ai_provenance: 0.10,
  longevity_potential: 0.08,
  epistemological_novelty: 0.05,
};

export const DIMENSION_LABELS_ES: Record<EpistemicDimension, string> = {
  methodological_rigor: 'Rigor metodológico (20 %)',
  reproducibility: 'Reproducibilidad (18 %)',
  citation_integrity: 'Integridad de citas (15 %)',
  peer_review_status: 'Revisión por pares (12 %)',
  data_transparency: 'Transparencia de datos (12 %)',
  ai_provenance: 'Procedencia IA (10 %)',
  longevity_potential: 'Longevidad documental (8 %)',
  epistemological_novelty: 'Novedad epistémica (5 %)',
};

export const QUALITY_THRESHOLDS = {
  platinum: 4.0,
  gold: 3.5,
  silver: 2.5,
  bronze: 1.5,
} as const;

export interface EpistemicProfile {
  litleId: string;
  title: string;
  domain: KnowledgeDomain;
  dimensions: Record<EpistemicDimension, QualityScore>;
  compositeScore: number;
  tier: QualityTier;
  methodology: string;
  tags: string[];
  aiAssisted: boolean;
  hasEvidenceChain: boolean;
  hasCryptoSignature: boolean;
  evaluatedAt: string;
}

export interface EpistemicAggregation {
  totalWorks: number;
  averageCompositeScore: number;
  dimensionAverages: Record<EpistemicDimension, number>;
  tierCounts: Record<QualityTier, number>;
  topTags: Array<{ tag: string; count: number }>;
}

const VALID_DOMAINS: ReadonlySet<KnowledgeDomain> = new Set([
  'technology', 'sciences', 'humanities', 'culture', 'politics',
  'economics', 'finance', 'education', 'critical-thought', 'mathematics',
  'physics', 'biology', 'medicine', 'engineering', 'philosophy',
]);

export function clampQualityScore(value: unknown): QualityScore {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const rounded = Math.round(num);
  if (rounded <= 0) return 0;
  if (rounded >= 5) return 5;
  return rounded as QualityScore;
}

export function calculateComposite(dimensions: Record<EpistemicDimension, QualityScore>): number {
  let score = 0;
  for (const [dim, weight] of Object.entries(DIMENSION_WEIGHTS) as Array<[EpistemicDimension, number]>) {
    score += (dimensions[dim] ?? 0) * weight;
  }
  return Math.round(score * 100) / 100;
}

export function getQualityTier(score: number): QualityTier {
  if (score >= QUALITY_THRESHOLDS.platinum) return 'platinum';
  if (score >= QUALITY_THRESHOLDS.gold) return 'gold';
  if (score >= QUALITY_THRESHOLDS.silver) return 'silver';
  if (score >= QUALITY_THRESHOLDS.bronze) return 'bronze';
  return 'unrated';
}

export function evaluateEpistemicProfile(input: {
  title: string;
  domain?: string;
  dimensions: Partial<Record<EpistemicDimension, unknown>>;
  methodology?: string;
  tags?: string[];
  aiAssisted?: boolean;
  hasEvidenceChain?: boolean;
  hasCryptoSignature?: boolean;
}): EpistemicProfile {
  const dimensions: Record<EpistemicDimension, QualityScore> = {
    methodological_rigor: clampQualityScore(input.dimensions.methodological_rigor),
    reproducibility: clampQualityScore(input.dimensions.reproducibility),
    citation_integrity: clampQualityScore(input.dimensions.citation_integrity),
    peer_review_status: clampQualityScore(input.dimensions.peer_review_status),
    data_transparency: clampQualityScore(input.dimensions.data_transparency),
    ai_provenance: clampQualityScore(input.dimensions.ai_provenance),
    longevity_potential: clampQualityScore(input.dimensions.longevity_potential),
    epistemological_novelty: clampQualityScore(input.dimensions.epistemological_novelty),
  };
  const compositeScore = calculateComposite(dimensions);
  const domainCandidate = (input.domain || 'technology') as KnowledgeDomain;
  const domain: KnowledgeDomain = VALID_DOMAINS.has(domainCandidate) ? domainCandidate : 'technology';
  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => sanitizeString(t, 32).toLowerCase()).filter(Boolean).slice(0, 10)
    : [];

  return {
    litleId: `LITLE-${randomUUID().slice(0, 8).toUpperCase()}`,
    title: sanitizeString(input.title, 140) || 'Obra sin título',
    domain,
    dimensions,
    compositeScore,
    tier: getQualityTier(compositeScore),
    methodology: sanitizeString(input.methodology || '', 300),
    tags,
    aiAssisted: Boolean(input.aiAssisted),
    hasEvidenceChain: Boolean(input.hasEvidenceChain),
    hasCryptoSignature: Boolean(input.hasCryptoSignature),
    evaluatedAt: new Date().toISOString(),
  };
}

export function aggregateEpistemic(profiles: EpistemicProfile[]): EpistemicAggregation {
  const dims = Object.keys(DIMENSION_WEIGHTS) as EpistemicDimension[];
  const dimensionAverages = {} as Record<EpistemicDimension, number>;
  const n = profiles.length;
  for (const dim of dims) {
    const sum = profiles.reduce((acc, p) => acc + (p.dimensions[dim] ?? 0), 0);
    dimensionAverages[dim] = n > 0 ? Math.round((sum / n) * 100) / 100 : 0;
  }
  const tierCounts: Record<QualityTier, number> = {
    platinum: 0,
    gold: 0,
    silver: 0,
    bronze: 0,
    unrated: 0,
  };
  const tagMap = new Map<string, number>();
  for (const p of profiles) {
    tierCounts[p.tier] = (tierCounts[p.tier] ?? 0) + 1;
    for (const t of p.tags) tagMap.set(t, (tagMap.get(t) ?? 0) + 1);
  }
  const avg = n > 0
    ? Math.round((profiles.reduce((acc, p) => acc + p.compositeScore, 0) / n) * 100) / 100
    : 0;
  const topTags = [...tagMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  return {
    totalWorks: n,
    averageCompositeScore: avg,
    dimensionAverages,
    tierCounts,
    topTags,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. ISABELLA CLAIM RADAR (from isabella-mexa-rh/src/lib/claim-radar)
// ═══════════════════════════════════════════════════════════════════════════

export type ClaimDomain =
  | 'academic'
  | 'territorial'
  | 'legal'
  | 'medical'
  | 'financial'
  | 'technical'
  | 'community';

export type EvidenceStatus =
  | 'insufficient'
  | 'contradicts'
  | 'unavailable'
  | 'needs-review';

export const HIGH_RISK_DOMAINS: ReadonlySet<ClaimDomain> = new Set([
  'academic',
  'territorial',
  'legal',
  'medical',
  'financial',
]);

const DOI_REGEX = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/;
const ORCID_REGEX = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

export interface ClaimEvaluation {
  claimId: string;
  assertion: string;
  domain: ClaimDomain;
  isHighRisk: boolean;
  source: string;
  sourceDoi: string | null;
  doiFormatValid: boolean;
  sourceOrcid: string | null;
  orcidFormatValid: boolean;
  evidenceLevel: EvidenceStatus;
  confidence: number;
  reasonCode: string;
  caveat: string;
  retrievalEqualsProof: false;
  evaluatedAt: string;
  expiresAt: string;
}

const VALID_CLAIM_DOMAINS: ReadonlySet<ClaimDomain> = new Set([
  'academic', 'territorial', 'legal', 'medical', 'financial', 'technical', 'community',
]);

/**
 * Local deterministic Claim Radar evaluation.
 * Strictly enforces OsoPanda1's rule: retrieval ≠ epistemic proof.
 * Never returns "supported" automatically without independent preserved verification.
 */
export function evaluateClaimLocal(input: {
  assertion: string;
  domain?: string;
  source?: string;
  sourceDoi?: string;
  sourceOrcid?: string;
  hasLocalEvidenceHash?: boolean;
  contradictingEvidenceFound?: boolean;
}): ClaimEvaluation {
  const assertion = sanitizeString(input.assertion, 600);
  const domainCandidate = (input.domain || 'technical') as ClaimDomain;
  const domain: ClaimDomain = VALID_CLAIM_DOMAINS.has(domainCandidate) ? domainCandidate : 'technical';
  const isHighRisk = HIGH_RISK_DOMAINS.has(domain);
  const source = sanitizeString(input.source || '', 240);
  const sourceDoi = input.sourceDoi ? sanitizeString(input.sourceDoi, 120) : null;
  const sourceOrcid = input.sourceOrcid ? sanitizeString(input.sourceOrcid, 32) : null;
  const doiFormatValid = Boolean(sourceDoi && DOI_REGEX.test(sourceDoi));
  const orcidFormatValid = Boolean(sourceOrcid && ORCID_REGEX.test(sourceOrcid));

  let evidenceLevel: EvidenceStatus;
  let confidence: number;
  let reasonCode: string;
  let caveat: string;

  if (!source) {
    evidenceLevel = 'unavailable';
    confidence = 0;
    reasonCode = 'NO_SOURCE_ATTRIBUTED';
    caveat = 'No se declaró una fuente identificable. Sin fuente trazable no existe verificación epistémica.';
  } else if (input.contradictingEvidenceFound) {
    evidenceLevel = 'contradicts';
    confidence = 0.3;
    reasonCode = 'EVIDENCE_CONTRADICTS_CLAIM';
    caveat = 'Se registró evidencia contradictoria bajo el mismo alcance; requiere revisión humana inmediata.';
  } else if (doiFormatValid && orcidFormatValid && input.hasLocalEvidenceHash) {
    evidenceLevel = isHighRisk ? 'insufficient' : 'needs-review';
    confidence = isHighRisk ? 0.6 : 0.72;
    reasonCode = isHighRisk ? 'HIGH_RISK_REQUIRES_HUMAN_REVIEW' : 'INDIRECT_EVIDENCE_HASHED';
    caveat =
      'Fuente con DOI, ORCID y hash local válidos, pero la recuperación técnica NO sustituye la verificación epistémica ni la revisión por pares.';
  } else if (doiFormatValid || input.hasLocalEvidenceHash) {
    evidenceLevel = 'insufficient';
    confidence = isHighRisk ? 0.48 : 0.55;
    reasonCode = 'INDIRECT_EVIDENCE';
    caveat =
      'Evidencia parcial (falta al menos uno de: DOI válido, ORCID válido o hash local conservado). La recuperación no es prueba definitiva.';
  } else {
    evidenceLevel = 'insufficient';
    confidence = 0.25;
    reasonCode = 'LOW_ATTRIBUTION_STRENGTH';
    caveat = 'Fuente declarada sin identificador persistente (DOI/ORCID) ni hash local conservado.';
  }

  if (isHighRisk) {
    confidence = Math.min(confidence, 0.6);
    caveat = `${caveat} [Dominio de alto riesgo: ${domain}]`;
  }

  const now = new Date();
  return {
    claimId: `CLM-${randomUUID().slice(0, 8).toUpperCase()}`,
    assertion,
    domain,
    isHighRisk,
    source,
    sourceDoi,
    doiFormatValid,
    sourceOrcid,
    orcidFormatValid,
    evidenceLevel,
    confidence: Math.round(confidence * 100) / 100,
    reasonCode,
    caveat,
    retrievalEqualsProof: false,
    evaluatedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 720 * 3600_000).toISOString(),
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. NODE ZERO 10-STEP KILL-SWITCH (from isabella-mexa-rh/src/lib/kill-switch)
// ═══════════════════════════════════════════════════════════════════════════

export type KillSwitchState =
  | 'normal'
  | 'egress-frozen'
  | 'quiesced'
  | 'requires-approval'
  | 'isolated'
  | 'restoring';

export type KillSwitchStepStatus = 'pending' | 'completed';

export interface KillSwitchStepRecord {
  step: number;
  code: string;
  action: string;
  automated: boolean;
  humanRequired: boolean;
  humanInstruction?: string;
  status: KillSwitchStepStatus;
  timestamp: string | null;
  approvedBy: string | null;
  note: string | null;
}

export interface KillSwitchEventRecord {
  eventId: string;
  trigger: string;
  severity: 'SEV-1' | 'SEV-2' | 'SEV-3';
  previousState: KillSwitchState;
  newState: KillSwitchState;
  steps: KillSwitchStepRecord[];
  activatedAt: string;
  resolvedAt: string | null;
  approvedBy: string | null;
}

const KILL_SWITCH_TEMPLATE: Array<Omit<KillSwitchStepRecord, 'status' | 'timestamp' | 'approvedBy' | 'note'>> = [
  { step: 1, code: 'FREEZE_EGRESS', action: 'Bloquear toda salida de red no esencial', automated: true, humanRequired: false },
  { step: 2, code: 'QUIESCE', action: 'Pausar workloads activos de forma ordenada', automated: true, humanRequired: false },
  { step: 3, code: 'SNAPSHOT_METADATA', action: 'Preservar metadatos forenses (logs, trazas, recibos)', automated: true, humanRequired: false },
  {
    step: 4,
    code: 'REVOKE_CAPABILITY',
    action: 'Revocar la capacidad o versión comprometida',
    automated: false,
    humanRequired: true,
    humanInstruction: 'Confirma explícitamente qué capacidad o release debe revocarse antes de aislar el workload.',
  },
  { step: 5, code: 'ISOLATE_WORKLOAD', action: 'Aislar solo el workload afectado (no todo el nodo)', automated: true, humanRequired: false },
  { step: 6, code: 'VERIFY_TRUST_ROOT', action: 'Verificar integridad de la raíz de confianza BookPI/TOIP', automated: true, humanRequired: false },
  {
    step: 7,
    code: 'RESTORE_KNOWN_GOOD',
    action: 'Restaurar la última versión firmada conocida buena',
    automated: false,
    humanRequired: true,
    humanInstruction: 'Selecciona o confirma la release firmada compatible para restaurar.',
  },
  { step: 8, code: 'HEALTH_CHECK', action: 'Ejecutar comprobaciones de readiness y pruebas sintéticas', automated: true, humanRequired: false },
  {
    step: 9,
    code: 'HUMAN_APPROVAL',
    action: 'Esperar autorización humana explícita para reanudar',
    automated: false,
    humanRequired: true,
    humanInstruction: 'Revisa los resultados del health check. Si todo está nominal, autoriza reanudar tráfico.',
  },
  { step: 10, code: 'RESUME', action: 'Reanudar tráfico de forma gradual y monitoreada', automated: true, humanRequired: false },
];

// ═══════════════════════════════════════════════════════════════════════════
// 6. OSOPANDA1 149-REPOSITORY GAP MATRIX
// ═══════════════════════════════════════════════════════════════════════════

export type GapStatus =
  | 'IMPLEMENTADO'
  | 'PARCIAL'
  | 'PENDIENTE'
  | 'FORK_EXTERNO'
  | 'EXCLUIDO_SEGURIDAD';

export interface TamvRepoRecord {
  id: number;
  owner: string;
  name: string;
  fullName: string;
  url: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  fork: boolean;
  sizeKb: number;
  pushedAt: string;
  topics: string[];
  license: string | null;
  epoch: string;
}

export interface RepoGapEntry {
  name: string;
  url: string;
  language: string;
  sizeKb: number;
  pushedAt: string;
  fork: boolean;
  status: GapStatus;
  tamvModule: string;
  reason: string;
  description: string;
}

const SECURITY_EXCLUDED_PATTERNS: Array<[RegExp, string]> = [
  [/reverse-shell/i, 'Biblioteca de shell inverso: excluida por política de seguridad defensiva.'],
  [/dogerat/i, 'Herramienta tipo RAT (acceso remoto no autorizado): excluida por seguridad.'],
  [/\bbanall\b|\bb2k4\b|gbanuserbot|gbanwatch/i, 'Bot de baneo/abuso masivo en mensajería: excluido por seguridad.'],
  [/scraper|telegramcopier|telegram-adder/i, 'Scraping / extracción automatizada de terceros: excluida por privacidad y ToS.'],
  [/skynet-system|skynet-userbot|elterrordetelegram|ironblood_userbot|thanubis-userbot|boost_userbot|ultroid|pyroman-userbot|zaid-userbot|dragon-userbot|lord-userbot|userbot-anubis|anubis_userbot/i, 'Userbot de automatización en Telegram no alineado con arquitectura TAMV soberana.'],
];

const IMPLEMENTED_EXACT: Record<string, { module: string; reason: string }> = {
  'litle-trust-fabric': {
    module: 'OsoPanda1 Core · Filtro Epistémico 8D + Rate Limit',
    reason: 'Filtro epistémico de 8 dimensiones (pesos exactos), umbrales platinum–bronze, rate limiter y referencia de cabeceras CSP integrados.',
  },
  'isabella-mexa-rh': {
    module: 'OsoPanda1 Core · Claim Radar + Kill-Switch + Sanitizer',
    reason: 'Claim Radar (regla recuperación ≠ prueba), Kill-Switch secuencial de 10 pasos con 3 puertas humanas y sanitizador de logs integrados.',
  },
  'desarrollo-tamv-online-network': {
    module: 'Hub TAMV · server/desarrolloBridge.ts',
    reason: 'Cuarentena de commits, ledger MSR 0.3.0, verificación PAT y contratos de gobernanza integrados.',
  },
  'tamv-core-atlas': {
    module: 'Atlas Soberano + Topología 3D',
    reason: 'Estructura maestra del ecosistema, metadatos y catálogo visual incorporados.',
  },
  'heptafederate-heart-3f66f855': {
    module: 'Heptafederación F1–F7 + Simulador de Impacto',
    reason: 'Topología causal F1–F7, circuit breakers y simulador de propagación/deriva activos.',
  },
  'nodo-cero': {
    module: 'Kill-Switch Nodo Cero + Kernel BookPI',
    reason: 'Protocolo de recuperación controlada y trazabilidad inmutable activos localmente.',
  },
  'isabella-ai-tina': {
    module: 'Isabella AI + Cola HITL',
    reason: 'Flujo de propuestas gobernadas con redacción de PII mexicana y supervisión humana.',
  },
  'ISABELLA-VERSION-TERMINUS-V6': {
    module: 'Isabella Omega + Guardas de Gobernanza',
    reason: 'Orquestación default-deny y separación proponente / autorizador / ejecutor.',
  },
  'rdm-digital-hub': {
    module: 'RDM-TOS Territorial OS',
    reason: 'Expedientes, alertas, economía local MXN y control de roles territoriales.',
  },
};

export function classifyOsoPandaRepo(repo: TamvRepoRecord): RepoGapEntry {
  const n = repo.name;

  for (const [rx, reason] of SECURITY_EXCLUDED_PATTERNS) {
    if (rx.test(n)) {
      return {
        name: n,
        url: repo.url,
        language: repo.language,
        sizeKb: repo.sizeKb,
        pushedAt: repo.pushedAt,
        fork: repo.fork,
        status: 'EXCLUIDO_SEGURIDAD',
        tamvModule: 'Ninguno (bloqueado)',
        reason,
        description: repo.description || '',
      };
    }
  }

  const exact = IMPLEMENTED_EXACT[n];
  if (exact) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: repo.fork,
      status: 'IMPLEMENTADO',
      tamvModule: exact.module,
      reason: exact.reason,
      description: repo.description || '',
    };
  }

  if (repo.fork) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: true,
      status: 'FORK_EXTERNO',
      tamvModule: 'Referencia externa',
      reason: 'Fork de repositorio de terceros; se conserva como referencia histórica sin importación automática de código.',
      description: repo.description || '',
    };
  }

  if (/isabella|advanceisa/i.test(n)) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: false,
      status: 'PARCIAL',
      tamvModule: 'Isabella AI / Gobernanza F4',
      reason: 'Variante o evolución de Isabella AI; principios clave ya están consolidados en el motor local y cola HITL.',
      description: repo.description || '',
    };
  }

  if (/rdm|real-del-monte|turismo|ltos/i.test(n)) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: false,
      status: 'PARCIAL',
      tamvModule: 'RDM-TOS / Territorio F5',
      reason: 'Módulo territorial o turístico de Real del Monte; la capa de expedientes, alertas y economía ya opera en RDM-TOS.',
      description: repo.description || '',
    };
  }

  if (/tamv|federaci|atlas|genesis|orchestrator|md-x4|quantum|sovereign|omniverse|nexus|metaverso|multiverso/i.test(n)) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: false,
      status: 'PARCIAL',
      tamvModule: 'Arquitectura TAMV / Kernel',
      reason: 'Componente conceptual o iteración web del ecosistema TAMV; su arquitectura base se refleja en el kernel y topología actuales.',
      description: repo.description || '',
    };
  }

  if (/metodo4l|utamv|curso-musica|access-academy|m-sica/i.test(n)) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: false,
      status: 'PENDIENTE',
      tamvModule: 'UTAMV / Método 4L',
      reason: 'Módulo educativo (Lectura, Lógica, Laboratorio, Legado) pendiente de integración como vista académica dedicada.',
      description: repo.description || '',
    };
  }

  if (/citemesh|symbol-forge|oso-data-weaver|alamexa|velia|ugc-con-estilo|dream-weaver|ragbot/i.test(n)) {
    return {
      name: n,
      url: repo.url,
      language: repo.language,
      sizeKb: repo.sizeKb,
      pushedAt: repo.pushedAt,
      fork: false,
      status: 'PENDIENTE',
      tamvModule: 'Laboratorio / Especialidades',
      reason: 'Herramienta especializada aún no incorporada; disponible para inspección de archivos en vivo desde esta vista.',
      description: repo.description || '',
    };
  }

  return {
    name: n,
    url: repo.url,
    language: repo.language,
    sizeKb: repo.sizeKb,
    pushedAt: repo.pushedAt,
    fork: false,
    status: 'PENDIENTE',
    tamvModule: 'Catálogo histórico',
    reason: 'Repositorio experimental, documental o heredado; pendiente de revisión manual si aporta lógica reusable.',
    description: repo.description || '',
  };
}

export function buildOsoPandaGapMatrix(repos: TamvRepoRecord[]) {
  const entries = repos
    .filter((r) => (r.owner || '').toLowerCase() === 'osopanda1')
    .map(classifyOsoPandaRepo);

  const counts: Record<GapStatus, number> = {
    IMPLEMENTADO: 0,
    PARCIAL: 0,
    PENDIENTE: 0,
    FORK_EXTERNO: 0,
    EXCLUIDO_SEGURIDAD: 0,
  };
  for (const e of entries) counts[e.status] += 1;

  const order: Record<GapStatus, number> = {
    IMPLEMENTADO: 0,
    PENDIENTE: 1,
    PARCIAL: 2,
    FORK_EXTERNO: 3,
    EXCLUIDO_SEGURIDAD: 4,
  };
  entries.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));

  return {
    total: entries.length,
    counts,
    entries,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// 7. STATEFUL ENGINE FACADE
// ═══════════════════════════════════════════════════════════════════════════

export class OsoPandaCoreEngine {
  private profiles: EpistemicProfile[] = [];
  private claims: ClaimEvaluation[] = [];
  private ksState: KillSwitchState = 'normal';
  private ksEvents: KillSwitchEventRecord[] = [];
  private readonly rtoMinutes = 30;
  private readonly rpoMinutes = 5;
  private readonly rateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });
  private readonly gapMatrix: ReturnType<typeof buildOsoPandaGapMatrix>;

  constructor(reposOverride?: TamvRepoRecord[]) {
    let repos = reposOverride;
    if (!repos) {
      try {
        const dataPath = path.resolve(process.cwd(), 'src/data/tamvData.json');
        const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        repos = Array.isArray(raw?.repos) ? (raw.repos as TamvRepoRecord[]) : [];
      } catch {
        repos = [];
      }
    }
    this.gapMatrix = buildOsoPandaGapMatrix(repos);

    // Seed two transparent local baseline evaluations
    this.profiles.push(
      evaluateEpistemicProfile({
        title: 'Protocolo BookPI SHA-256 + Cadena de Evidencia Local (Referencia)',
        domain: 'engineering',
        dimensions: {
          methodological_rigor: 4,
          reproducibility: 5,
          citation_integrity: 4,
          peer_review_status: 2,
          data_transparency: 5,
          ai_provenance: 4,
          longevity_potential: 4,
          epistemological_novelty: 3,
        },
        methodology: 'Evaluación local determinista sobre pruebas unitarias y hash encadenado (sin revisión externa por pares).',
        tags: ['tamv', 'bookpi', 'reproducible'],
        aiAssisted: false,
        hasEvidenceChain: true,
        hasCryptoSignature: true,
      })
    );
    this.claims.push(
      evaluateClaimLocal({
        assertion: 'El encadenamiento SHA-256 local detecta alteraciones posteriores en recibos BookPI dentro de la sesión.',
        domain: 'technical',
        source: 'Suite local tests/kernelBookPi.test.ts',
        hasLocalEvidenceHash: true,
      })
    );
  }

  checkRateLimit(clientKey: string, override?: Partial<RateLimitConfig>): RateLimitResult {
    return this.rateLimiter.check(sanitizeString(clientKey || 'local', 80), override);
  }

  evaluateEpistemic(input: Parameters<typeof evaluateEpistemicProfile>[0]): EpistemicProfile {
    const profile = evaluateEpistemicProfile(input);
    this.profiles.unshift(profile);
    if (this.profiles.length > 50) this.profiles.pop();
    return profile;
  }

  evaluateClaim(input: Parameters<typeof evaluateClaimLocal>[0]): ClaimEvaluation {
    const claim = evaluateClaimLocal(input);
    this.claims.unshift(claim);
    if (this.claims.length > 50) this.claims.pop();
    return claim;
  }

  triggerKillSwitch(trigger: string, severity: 'SEV-1' | 'SEV-2' | 'SEV-3' = 'SEV-2'): KillSwitchEventRecord {
    const cleanTrigger = sanitizeString(trigger, 180) || 'Disrupción controlada manual';
    const sev: 'SEV-1' | 'SEV-2' | 'SEV-3' =
      severity === 'SEV-1' || severity === 'SEV-3' ? severity : 'SEV-2';
    const prev = this.ksState;
    this.ksState = 'egress-frozen';
    const event: KillSwitchEventRecord = {
      eventId: `KS-${randomUUID().slice(0, 8).toUpperCase()}`,
      trigger: cleanTrigger,
      severity: sev,
      previousState: prev,
      newState: 'egress-frozen',
      steps: KILL_SWITCH_TEMPLATE.map((s) => ({
        ...s,
        status: 'pending',
        timestamp: null,
        approvedBy: null,
        note: null,
      })),
      activatedAt: new Date().toISOString(),
      resolvedAt: null,
      approvedBy: null,
    };
    this.ksEvents.unshift(event);
    if (this.ksEvents.length > 20) this.ksEvents.pop();
    return event;
  }

  /**
   * Advances the next pending step in strict sequence.
   * Human-required steps (4, 7, 9) refuse to execute unless `approvedBy` is provided.
   */
  advanceKillSwitch(eventId: string, opts?: { approvedBy?: string; note?: string }) {
    const event = this.ksEvents.find((e) => e.eventId === eventId);
    if (!event) return { ok: false as const, error: 'Evento Kill-Switch no encontrado.' };
    if (event.resolvedAt) return { ok: false as const, error: 'Este evento ya fue cerrado.' };

    const next = event.steps.find((s) => s.status === 'pending');
    if (!next) return { ok: false as const, error: 'Todos los pasos ya fueron completados.' };

    const approver = sanitizeString(opts?.approvedBy || '', 80);
    if (next.humanRequired && !approver) {
      this.ksState = 'requires-approval';
      event.newState = 'requires-approval';
      return {
        ok: false as const,
        requiresHuman: true,
        step: next,
        error: `El paso ${next.step} (${next.code}) requiere autorización humana explícita.`,
      };
    }

    next.status = 'completed';
    next.timestamp = new Date().toISOString();
    next.approvedBy = next.humanRequired ? approver : 'Sistema automático (Nodo Cero)';
    next.note = opts?.note ? sanitizeString(opts.note, 200) : null;

    const upcoming = event.steps.find((s) => s.status === 'pending');
    if (!upcoming) {
      this.ksState = 'normal';
      event.newState = 'normal';
      event.resolvedAt = new Date().toISOString();
      event.approvedBy = approver || event.steps[8]?.approvedBy || 'Operador Nodo Cero';
    } else if (upcoming.humanRequired) {
      this.ksState = 'requires-approval';
      event.newState = 'requires-approval';
    } else if (next.step <= 3) {
      this.ksState = 'quiesced';
      event.newState = 'quiesced';
    } else if (next.step <= 6) {
      this.ksState = 'isolated';
      event.newState = 'isolated';
    } else {
      this.ksState = 'restoring';
      event.newState = 'restoring';
    }

    return { ok: true as const, event, completedStep: next, state: this.ksState };
  }

  resetKillSwitch() {
    this.ksState = 'normal';
    const active = this.ksEvents.find((e) => !e.resolvedAt);
    if (active) {
      active.resolvedAt = new Date().toISOString();
      active.newState = 'normal';
      active.approvedBy = active.approvedBy || 'Reinicio operativo manual';
    }
    return this.getKillSwitchSnapshot();
  }

  getKillSwitchSnapshot() {
    return {
      state: this.ksState,
      rtoMinutes: this.rtoMinutes,
      rpoMinutes: this.rpoMinutes,
      activeEvent: this.ksEvents.find((e) => !e.resolvedAt) || null,
      history: this.ksEvents.slice(0, 10),
      stepsTemplate: KILL_SWITCH_TEMPLATE,
    };
  }

  getSnapshot() {
    return {
      gapMatrix: this.gapMatrix,
      epistemic: {
        weights: DIMENSION_WEIGHTS,
        labelsEs: DIMENSION_LABELS_ES,
        thresholds: QUALITY_THRESHOLDS,
        aggregation: aggregateEpistemic(this.profiles),
        profiles: this.profiles.slice(0, 25),
      },
      claimRadar: {
        highRiskDomains: [...HIGH_RISK_DOMAINS],
        claims: this.claims.slice(0, 25),
      },
      killSwitch: this.getKillSwitchSnapshot(),
      securityHeadersReference: STANDALONE_SECURITY_HEADERS_REFERENCE,
      rateLimitActiveClients: this.rateLimiter.size(),
      sourceRepos: [
        'https://github.com/OsoPanda1/litle-trust-fabric',
        'https://github.com/OsoPanda1/isabella-mexa-rh',
      ],
    };
  }
}
