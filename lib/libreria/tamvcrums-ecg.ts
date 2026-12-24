/**
 * TAMVCrums + ECG Emocional (Librería Maestra Isabella / TAMV).
 *
 * Implementa el clasificador determinista de patrones de uso descrito en
 * 03_05_TAMVCrums_y_ECG_Emocional_Trazabilidad.txt, la jerarquía de
 * consentimiento de 4 capas y un almacén en memoria con seudonimización,
 * panel personal, exportación, borrado y agregados anónimos.
 *
 * Límites explícitos:
 * - No es diagnóstico clínico ni inferencia médica.
 * - No usa sensores biométricos ni reloj interno.
 * - No certifica cumplimiento legal (GDPR, AI Act, LFPDPPP): legalCompliance=UNVERIFIED.
 * - No persiste fuera de memoria; la persistencia durable es responsabilidad del llamador.
 */

import { createHash } from "node:crypto";

import {
  canonicalDigest,
  canonicalJson,
  requireFinite,
  requireIntRange,
  requireRecord,
  requireString,
} from "../governance/canonical-json.ts";
import {
  constantTimeEqual,
  derivePseudoId,
  hmacSha256Base64,
  hmacSha256Hex,
} from "./crypto.ts";

export const ECG_PATTERNS = ["stable", "focused", "overloaded", "scattered"] as const;
export type EcgPattern = (typeof ECG_PATTERNS)[number];

export const SELF_REPORTS = ["bien", "estresado", "en_flow"] as const;
export type SelfReport = (typeof SELF_REPORTS)[number];

export const TAMV_CRUM_MODULES = [
  "dreamspace",
  "banco-tamv",
  "comunidad",
  "feed",
  "xr",
  "utamv",
  "play-and-go",
  "xclusive",
] as const;
export type TamvCrumModule = (typeof TAMV_CRUM_MODULES)[number];

export const TAMV_CRUM_ACTIONS = [
  "view",
  "create",
  "launch",
  "buy",
  "report",
  "share",
  "complete",
  "export",
] as const;
export type TamvCrumAction = (typeof TAMV_CRUM_ACTIONS)[number];

export const TAMV_CRUMS_SCHEMA = "TAMV-TAMVCRUMS-ECG-V1" as const;
export const TAMV_CRUMS_LIMITS = {
  clinicalDiagnosis: false,
  legalCompliance: "UNVERIFIED",
  operationalVerification: "UNVERIFIED",
  rawBiometricSensorsUsed: false,
  retention: "in-memory/ephemeral",
} as const;

/**
 * Umbrales declarados como hipótesis de ingeniería (no validados clínicamente).
 * Se documentan como constantes para que cualquier cambio sea explícito.
 */
export const ECG_THRESHOLDS = {
  overloadedSessionMin: 60,
  overloadedBurstActionsPer30Sec: 20,
  focusedTimeOnPageMin: 8,
  focusedMaxNavJumpsPer10Min: 3,
  scatteredNavJumpsPer10Min: 15,
  minSignalSessionMin: 1,
  automationBurstActionsPer30Sec: 60,
  automationNavJumpsPer10Min: 120,
} as const;

export interface EcgFeatures {
  sessionDurationMin: number;
  timeOnPageMin: number;
  navJumpsPer10Min: number;
  burstActionsPer30Sec: number;
  revisitRate: number;
  selfReport?: SelfReport | null;
}

export interface EcgClassification {
  pattern: EcgPattern | null;
  confidence: number;
  rule: string;
  lowSignal: boolean;
  displayable: boolean;
  excludedFromEcg: boolean;
  automationFlagged: boolean;
  featuresDigest: string;
  limits: typeof TAMV_CRUMS_LIMITS;
}

function isSelfReport(value: unknown): value is SelfReport {
  return typeof value === "string" && (SELF_REPORTS as readonly string[]).includes(value);
}

function validateFeatures(raw: unknown): EcgFeatures {
  const input = requireRecord("ecgFeatures", raw);
  const features: EcgFeatures = {
    sessionDurationMin: requireFinite("sessionDurationMin", input.sessionDurationMin),
    timeOnPageMin: requireFinite("timeOnPageMin", input.timeOnPageMin),
    navJumpsPer10Min: requireFinite("navJumpsPer10Min", input.navJumpsPer10Min),
    burstActionsPer30Sec: requireFinite("burstActionsPer30Sec", input.burstActionsPer30Sec),
    revisitRate: requireFinite("revisitRate", input.revisitRate),
    selfReport: input.selfReport === undefined || input.selfReport === null
      ? null
      : isSelfReport(input.selfReport)
        ? input.selfReport
        : (() => {
            throw new Error("selfReport: valor no permitido");
          })(),
  };
  for (const [name, value] of Object.entries(features)) {
    if (typeof value === "number" && value < 0) {
      throw new Error(`${name}: no puede ser negativo`);
    }
  }
  return features;
}

function classificationDigest(features: EcgFeatures, pattern: EcgPattern | null, confidence: number, rule: string): string {
  return canonicalDigest("TAMV-TAMVCRUMS-ECG-CLASSIFICATION-V1", {
    features,
    pattern,
    confidence,
    rule,
  });
}

/**
 * Clasificador determinista basado en las reglas publicadas. Si el patrón de
 * actividad es físicamente imposible se excluye del ECG emocional (flag
 * `automation`) en lugar de etiquetar a la persona.
 */
export function classifyEcgPattern(raw: unknown): EcgClassification {
  const features = validateFeatures(raw);
  const base = {
    lowSignal: false,
    displayable: true,
    excludedFromEcg: false,
    automationFlagged: false,
    limits: TAMV_CRUMS_LIMITS,
  } as const;

  if (
    features.burstActionsPer30Sec > ECG_THRESHOLDS.automationBurstActionsPer30Sec ||
    features.navJumpsPer10Min > ECG_THRESHOLDS.automationNavJumpsPer10Min
  ) {
    return {
      ...base,
      pattern: null,
      confidence: 0,
      rule: "automation_excluded",
      excludedFromEcg: true,
      automationFlagged: true,
      displayable: false,
      featuresDigest: classificationDigest(features, null, 0, "automation_excluded"),
    };
  }

  if (features.sessionDurationMin < ECG_THRESHOLDS.minSignalSessionMin && features.selfReport == null) {
    const pattern: EcgPattern = "stable";
    const confidence = 0.25;
    const rule = "low_signal_short_session";
    return {
      ...base,
      pattern,
      confidence,
      rule,
      lowSignal: true,
      displayable: false,
      featuresDigest: classificationDigest(features, pattern, confidence, rule),
    };
  }

  let pattern: EcgPattern;
  let confidence: number;
  let rule: string;
  if (
    features.sessionDurationMin > ECG_THRESHOLDS.overloadedSessionMin &&
    features.burstActionsPer30Sec > ECG_THRESHOLDS.overloadedBurstActionsPer30Sec
  ) {
    pattern = "overloaded";
    confidence = 0.7;
    rule = "hard_overload";
  } else if (
    features.timeOnPageMin > ECG_THRESHOLDS.focusedTimeOnPageMin &&
    features.navJumpsPer10Min < ECG_THRESHOLDS.focusedMaxNavJumpsPer10Min
  ) {
    pattern = "focused";
    confidence = 0.7;
    rule = "hard_focus";
  } else if (features.navJumpsPer10Min > ECG_THRESHOLDS.scatteredNavJumpsPer10Min) {
    pattern = "scattered";
    confidence = 0.6;
    rule = "hard_scattered";
  } else if (features.selfReport === "estresado") {
    pattern = "overloaded";
    confidence = 0.8;
    rule = "self_report_stressed";
  } else if (features.selfReport === "en_flow") {
    pattern = "focused";
    confidence = 0.8;
    rule = "self_report_flow";
  } else {
    pattern = "stable";
    confidence = 0.5;
    rule = "default_stable";
  }

  return {
    ...base,
    pattern,
    confidence,
    rule,
    featuresDigest: classificationDigest(features, pattern, confidence, rule),
  };
}

/* ------------------------- Consentimiento granular 4 capas ------------------------- */

export const TAMV_CONSENT_LAYERS = [
  "sessionTelemetry",
  "episodicContext",
  "semanticLongTerm",
  "biometricAffect",
] as const;
export type TamvConsentLayer = (typeof TAMV_CONSENT_LAYERS)[number];

export interface TamvConsent {
  sessionTelemetry: boolean;
  episodicContext: boolean;
  semanticLongTerm: boolean;
  biometricAffect: boolean;
}

export interface EffectiveConsent {
  valid: boolean;
  errors: string[];
  effective: TamvConsent;
  requested: TamvConsent;
}

export type TamvConsentUse =
  | "personal_timeline"
  | "episodic_store"
  | "semantic_memory"
  | "affective_adaptation"
  | "anonymous_research";

const CONSENT_REQUIREMENT: Record<TamvConsentUse, TamvConsentLayer> = {
  personal_timeline: "sessionTelemetry",
  episodic_store: "episodicContext",
  semantic_memory: "semanticLongTerm",
  affective_adaptation: "biometricAffect",
  anonymous_research: "episodicContext",
};

const CONSENT_ORDER: readonly TamvConsentLayer[] = TAMV_CONSENT_LAYERS;

/**
 * La jerarquía es acumulativa: una capa superior sin todas las inferiores se
 * considera no concedida (fail-closed), aunque el booleano aislado sea true.
 */
export function resolveEffectiveConsent(raw: unknown): EffectiveConsent {
  const errors: string[] = [];
  const requested: TamvConsent = {
    sessionTelemetry: false,
    episodicContext: false,
    semanticLongTerm: false,
    biometricAffect: false,
  };
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return {
      valid: false,
      errors: ["consent: objeto obligatorio"],
      effective: { ...requested },
      requested,
    };
  }
  const record = raw as Record<string, unknown>;
  for (const layer of TAMV_CONSENT_LAYERS) {
    if (!Object.prototype.hasOwnProperty.call(record, layer) || typeof record[layer] !== "boolean") {
      errors.push(`${layer}: booleano explícito obligatorio`);
      continue;
    }
    requested[layer] = record[layer] as boolean;
  }
  const effective: TamvConsent = {
    sessionTelemetry: false,
    episodicContext: false,
    semanticLongTerm: false,
    biometricAffect: false,
  };
  let chain = errors.length === 0;
  for (const layer of CONSENT_ORDER) {
    chain = chain && requested[layer];
    effective[layer] = chain;
  }
  return { valid: errors.length === 0, errors, effective, requested };
}

export interface ConsentUseDecision {
  allowed: boolean;
  use: TamvConsentUse;
  requiredLayer: TamvConsentLayer;
  effectiveConsent: TamvConsent;
  reasons: string[];
}

export function evaluateConsentUse(rawConsent: unknown, use: TamvConsentUse): ConsentUseDecision {
  const resolved = resolveEffectiveConsent(rawConsent);
  const requiredLayer = CONSENT_REQUIREMENT[use];
  if (!requiredLayer) {
    return {
      allowed: false,
      use,
      requiredLayer: "biometricAffect",
      effectiveConsent: resolved.effective,
      reasons: ["uso de consentimiento desconocido"],
    };
  }
  if (!resolved.valid) {
    return {
      allowed: false,
      use,
      requiredLayer,
      effectiveConsent: resolved.effective,
      reasons: resolved.errors,
    };
  }
  const allowed = resolved.effective[requiredLayer];
  return {
    allowed,
    use,
    requiredLayer,
    effectiveConsent: resolved.effective,
    reasons: allowed ? [] : [`capa ${requiredLayer} no concedida de forma efectiva`],
  };
}

/* ------------------------------ Firma de eventos ------------------------------ */

export function signCrumPayload(payload: unknown, serviceSecret: string): string {
  return hmacSha256Base64(serviceSecret, canonicalJson(payload));
}

export function verifyCrumPayloadSignature(
  payload: unknown,
  signature: unknown,
  serviceSecret: string,
): boolean {
  try {
    if (typeof signature !== "string" || signature.length === 0) return false;
    const expected = Buffer.from(signCrumPayload(payload, serviceSecret), "base64");
    const provided = Buffer.from(signature, "base64");
    return constantTimeEqual(expected, provided);
  } catch {
    return false;
  }
}

/* ------------------------------ Almacén en memoria ------------------------------ */

export interface TamvCrumRecord {
  crumId: string;
  pseudoId: string;
  sessionId: string;
  occurredAt: string;
  module: TamvCrumModule;
  action: TamvCrumAction;
  contextId: string | null;
  durationMs: number;
  navJumps: number;
  repeats: number;
  selfReport: SelfReport | null;
  ecgPattern: EcgPattern | null;
  ecgConfidence: number;
  impactCredits: number;
  impactConnections: number;
  flags: string[];
  researchOptIn: boolean;
}

export interface TamvCrumIngestInput {
  userId: string;
  sessionId: string;
  occurredAt: string;
  module: TamvCrumModule;
  action: TamvCrumAction;
  contextId?: string | null;
  durationMs: number;
  navJumps: number;
  repeats?: number;
  selfReport?: SelfReport | null;
  burstActionsPer30Sec?: number;
  timeOnPageMin?: number;
  impactCredits?: number;
  impactConnections?: number;
  consent: TamvConsent;
  researchOptIn?: boolean;
}

export interface TimelineEntry {
  crumId: string;
  timestamp: string;
  module: TamvCrumModule;
  action: TamvCrumAction;
  contextId: string | null;
  ecgPattern: EcgPattern | null;
  ecgConfidence: number;
  impactCredits: number;
  impactConnections: number;
  flags: string[];
}

export interface IngestResult {
  stored: boolean;
  crumId: string | null;
  reason: "stored" | "consent_denied" | "invalid_consent" | "duplicate_crum";
  classification: EcgClassification | null;
  record: TamvCrumRecord | null;
}

function requireIsoTimestamp(name: string, value: unknown): string {
  const text = requireString(name, value, 64);
  if (!Number.isFinite(Date.parse(text))) throw new Error(`${name}: marca ISO inválida`);
  return text;
}

function isModule(value: unknown): value is TamvCrumModule {
  return typeof value === "string" && (TAMV_CRUM_MODULES as readonly string[]).includes(value);
}

function isAction(value: unknown): value is TamvCrumAction {
  return typeof value === "string" && (TAMV_CRUM_ACTIONS as readonly string[]).includes(value);
}

function toTimelineEntry(record: TamvCrumRecord): TimelineEntry {
  return {
    crumId: record.crumId,
    timestamp: record.occurredAt,
    module: record.module,
    action: record.action,
    contextId: record.contextId,
    ecgPattern: record.ecgPattern,
    ecgConfidence: record.ecgConfidence,
    impactCredits: record.impactCredits,
    impactConnections: record.impactConnections,
    flags: [...record.flags],
  };
}

export interface AnonymousAggregateBucket {
  module: TamvCrumModule;
  ecgPattern: EcgPattern | "excluded" | "low_signal";
  count: number;
  averageDurationMs: number;
}

export interface AnonymousAggregates {
  totalEvents: number;
  buckets: AnonymousAggregateBucket[];
  filters: { from: string | null; to: string | null };
  containsPseudoIds: false;
  containsCrumIds: false;
  generatedAt: string;
  digest: string;
}

export class TamvCrumsStore {
  private readonly records = new Map<string, TamvCrumRecord>();
  private readonly pseudonymSecret: string;

  constructor(pseudonymSecret: string) {
    if (typeof pseudonymSecret !== "string" || pseudonymSecret.length < 16) {
      throw new Error("pseudonymSecret: se requiere una clave de al menos 16 caracteres");
    }
    this.pseudonymSecret = pseudonymSecret;
  }

  pseudoIdFor(userId: string): string {
    return derivePseudoId(userId, this.pseudonymSecret);
  }

  ingest(raw: unknown): IngestResult {
    const input = requireRecord("tamvCrum", raw) as unknown as TamvCrumIngestInput;
    const consentDecision = evaluateConsentUse(input.consent, "episodic_store");
    if (!consentDecision.allowed) {
      return {
        stored: false,
        crumId: null,
        reason: consentDecision.reasons.some((reason) => reason.includes("obligatorio"))
          ? "invalid_consent"
          : "consent_denied",
        classification: null,
        record: null,
      };
    }

    const userId = requireString("userId", input.userId, 256);
    const sessionId = requireString("sessionId", input.sessionId, 128);
    const occurredAt = requireIsoTimestamp("occurredAt", input.occurredAt);
    if (!isModule(input.module)) throw new Error("module: valor no permitido");
    if (!isAction(input.action)) throw new Error("action: valor no permitido");
    const contextId = input.contextId === undefined || input.contextId === null
      ? null
      : requireString("contextId", input.contextId, 128);
    const durationMs = requireIntRange("durationMs", input.durationMs, 0, 24 * 60 * 60 * 1000);
    const navJumps = requireIntRange("navJumps", input.navJumps, 0, 100_000);
    const repeats = input.repeats === undefined ? 0 : requireIntRange("repeats", input.repeats, 0, 100_000);
    const selfReport = input.selfReport === undefined || input.selfReport === null
      ? null
      : isSelfReport(input.selfReport)
        ? input.selfReport
        : (() => {
            throw new Error("selfReport: valor no permitido");
          })();
    const burstActionsPer30Sec = input.burstActionsPer30Sec === undefined
      ? 0
      : requireFinite("burstActionsPer30Sec", input.burstActionsPer30Sec);
    if (burstActionsPer30Sec < 0) throw new Error("burstActionsPer30Sec: no puede ser negativo");
    const timeOnPageMin = input.timeOnPageMin === undefined
      ? durationMs / 60_000
      : requireFinite("timeOnPageMin", input.timeOnPageMin);
    if (timeOnPageMin < 0) throw new Error("timeOnPageMin: no puede ser negativo");
    const impactCredits = input.impactCredits === undefined ? 0 : requireFinite("impactCredits", input.impactCredits);
    if (impactCredits < 0) throw new Error("impactCredits: no puede ser negativo");
    const impactConnections = input.impactConnections === undefined
      ? 0
      : requireIntRange("impactConnections", input.impactConnections, 0, 100_000);

    const pseudoId = this.pseudoIdFor(userId);
    const crumId = `c_${createHash("sha256")
      .update(canonicalJson({ pseudoId, sessionId, occurredAt, module: input.module, action: input.action, contextId, durationMs, navJumps, repeats }))
      .digest("hex")
      .slice(0, 24)}`;
    if (this.records.has(crumId)) {
      return { stored: false, crumId, reason: "duplicate_crum", classification: null, record: null };
    }

    const sessionDurationMin = durationMs / 60_000;
    const navJumpsPer10Min = sessionDurationMin > 0 ? navJumps * (10 / sessionDurationMin) : navJumps;
    const classification = classifyEcgPattern({
      sessionDurationMin,
      timeOnPageMin,
      navJumpsPer10Min,
      burstActionsPer30Sec,
      revisitRate: repeats,
      selfReport,
    });
    const researchDecision = evaluateConsentUse(input.consent, "anonymous_research");
    const researchOptIn = input.researchOptIn === true && researchDecision.allowed;
    const record: TamvCrumRecord = {
      crumId,
      pseudoId,
      sessionId,
      occurredAt,
      module: input.module,
      action: input.action,
      contextId,
      durationMs,
      navJumps,
      repeats,
      selfReport,
      ecgPattern: classification.pattern,
      ecgConfidence: classification.confidence,
      impactCredits,
      impactConnections,
      flags: classification.automationFlagged ? ["automation"] : [],
      researchOptIn,
    };
    this.records.set(crumId, record);
    return { stored: true, crumId, reason: "stored", classification, record };
  }

  personalTimeline(raw: {
    userId: string;
    consent: TamvConsent;
    from?: string | null;
    to?: string | null;
  }): { allowed: boolean; reasons: string[]; timeline: TimelineEntry[]; digest: string } {
    const input = requireRecord("timelineQuery", raw);
    const decision = evaluateConsentUse(input.consent, "personal_timeline");
    if (!decision.allowed) {
      return {
        allowed: false,
        reasons: decision.reasons,
        timeline: [],
        digest: canonicalDigest("TAMV-TAMVCRUMS-TIMELINE-V1", { allowed: false }),
      };
    }
    const pseudoId = this.pseudoIdFor(requireString("userId", input.userId, 256));
    const from = input.from == null ? null : requireIsoTimestamp("from", input.from);
    const to = input.to == null ? null : requireIsoTimestamp("to", input.to);
    const fromMs = from === null ? null : Date.parse(from);
    const toMs = to === null ? null : Date.parse(to);
    if (fromMs !== null && toMs !== null && fromMs > toMs) throw new Error("from: no puede ser posterior a to");
    const timeline = [...this.records.values()]
      .filter((record) => record.pseudoId === pseudoId)
      .filter((record) => {
        const at = Date.parse(record.occurredAt);
        return (fromMs === null || at >= fromMs) && (toMs === null || at <= toMs);
      })
      .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.crumId.localeCompare(b.crumId))
      .map(toTimelineEntry);
    return {
      allowed: true,
      reasons: [],
      timeline,
      digest: canonicalDigest("TAMV-TAMVCRUMS-TIMELINE-V1", { allowed: true, timeline }),
    };
  }

  exportPersonalData(raw: {
    userId: string;
    consent: TamvConsent;
    requestedAt: string;
  }): { allowed: boolean; reasons: string[]; export: Record<string, unknown> | null; digest: string } {
    const input = requireRecord("exportRequest", raw);
    const requestedAt = requireIsoTimestamp("requestedAt", input.requestedAt);
    const timeline = this.personalTimeline({
      userId: requireString("userId", input.userId, 256),
      consent: input.consent as TamvConsent,
      from: null,
      to: null,
    });
    if (!timeline.allowed) {
      return {
        allowed: false,
        reasons: timeline.reasons,
        export: null,
        digest: canonicalDigest("TAMV-TAMVCRUMS-EXPORT-V1", { allowed: false }),
      };
    }
    const body = {
      schema: TAMV_CRUMS_SCHEMA,
      generatedAt: requestedAt,
      timeline: timeline.timeline,
      consent: resolveEffectiveConsent(input.consent).effective,
      limits: TAMV_CRUMS_LIMITS,
    };
    const digest = canonicalDigest("TAMV-TAMVCRUMS-EXPORT-V1", body);
    return { allowed: true, reasons: [], export: { ...body, digest }, digest };
  }

  erasePersonalData(raw: {
    userId: string;
    requestedAt: string;
    confirmed: boolean;
  }): { erased: boolean; purgedCount: number; receiptDigest: string; reason: string } {
    const input = requireRecord("eraseRequest", raw);
    const requestedAt = requireIsoTimestamp("requestedAt", input.requestedAt);
    if (input.confirmed !== true) {
      return {
        erased: false,
        purgedCount: 0,
        receiptDigest: canonicalDigest("TAMV-TAMVCRUMS-ERASE-V1", { requestedAt, erased: false }),
        reason: "confirmación explícita obligatoria",
      };
    }
    const pseudoId = this.pseudoIdFor(requireString("userId", input.userId, 256));
    let purgedCount = 0;
    for (const [id, record] of this.records) {
      if (record.pseudoId === pseudoId) {
        this.records.delete(id);
        purgedCount += 1;
      }
    }
    return {
      erased: true,
      purgedCount,
      receiptDigest: canonicalDigest("TAMV-TAMVCRUMS-ERASE-V1", {
        requestedAt,
        erased: true,
        purgedCount,
        retention: "0-days",
      }),
      reason: "datos eliminados del almacén en memoria",
    };
  }

  anonymousAggregates(raw: { from?: string | null; to?: string | null; generatedAt: string }): AnonymousAggregates {
    const input = requireRecord("aggregateQuery", raw);
    const generatedAt = requireIsoTimestamp("generatedAt", input.generatedAt);
    const from = input.from == null ? null : requireIsoTimestamp("from", input.from);
    const to = input.to == null ? null : requireIsoTimestamp("to", input.to);
    const fromMs = from === null ? null : Date.parse(from);
    const toMs = to === null ? null : Date.parse(to);
    if (fromMs !== null && toMs !== null && fromMs > toMs) throw new Error("from: no puede ser posterior a to");

    const selected = [...this.records.values()].filter((record) => {
      if (!record.researchOptIn) return false;
      const at = Date.parse(record.occurredAt);
      return (fromMs === null || at >= fromMs) && (toMs === null || at <= toMs);
    });
    const groups = new Map<string, { module: TamvCrumModule; ecgPattern: AnonymousAggregateBucket["ecgPattern"]; count: number; totalDurationMs: number }>();
    for (const record of selected) {
      const bucketKey: AnonymousAggregateBucket["ecgPattern"] = record.ecgPattern
        ?? (record.flags.includes("automation") ? "excluded" : "low_signal");
      const key = `${record.module}|${bucketKey}`;
      const group = groups.get(key) ?? { module: record.module, ecgPattern: bucketKey, count: 0, totalDurationMs: 0 };
      group.count += 1;
      group.totalDurationMs += record.durationMs;
      groups.set(key, group);
    }
    const buckets: AnonymousAggregateBucket[] = [...groups.values()]
      .map((group) => ({
        module: group.module,
        ecgPattern: group.ecgPattern,
        count: group.count,
        averageDurationMs: group.totalDurationMs / group.count,
      }))
      .sort((a, b) => a.module.localeCompare(b.module) || a.ecgPattern.localeCompare(b.ecgPattern));
    const body = {
      totalEvents: selected.length,
      buckets,
      filters: { from, to },
      containsPseudoIds: false as const,
      containsCrumIds: false as const,
      generatedAt,
    };
    return { ...body, digest: canonicalDigest("TAMV-TAMVCRUMS-AGGREGATE-V1", body) };
  }

  size(): number {
    return this.records.size;
  }
}

export function createTamvCrumsStore(pseudonymSecret: string): TamvCrumsStore {
  return new TamvCrumsStore(pseudonymSecret);
}

/** Utilidad para pruebas y servicios internos: digest de un lote firmado. */
export function batchIntegrityDigest(records: readonly TimelineEntry[]): string {
  return canonicalDigest("TAMV-TAMVCRUMS-BATCH-V1", { records });
}

/** Ayuda de seudonimización para integraciones que ya tienen su propio almacén. */
export function pseudonymizeUser(userId: string, secret: string): string {
  return derivePseudoId(userId, secret);
}

/** Firma HMAC de servicio para lotes internos (no usar como secreto embebido). */
export function signCrumBatch(records: readonly TimelineEntry[], serviceSecret: string): string {
  return hmacSha256Hex(serviceSecret, canonicalJson({ records }));
}
