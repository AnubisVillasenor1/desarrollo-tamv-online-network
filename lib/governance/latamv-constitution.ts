/**
 * Núcleo ejecutable de la Constitución LATAMV (CANON-EOC-TAMV-GOVERNANCE-2026-V1.0)
 * derivada de la Librería Maestra Isabella AI / TAMV:
 *  - Ecuación de legitimidad de 8 factores con DEFAULT = DENY.
 *  - 8 controles universales y 5 Jurisdictional Packs declarados.
 *  - TJG: higiene determinista de PII por patrones (no es AST completo).
 *  - TPG: genoma de procedencia SHA3-512.
 *  - LCM: vector de modulación cognitiva L/E/R en [0,1]^3.
 *
 * Límites honestos: funciones puras, sin red, sin persistencia, sin reloj interno.
 * No concede autoridad, no certifica cumplimiento legal y no sustituye auditoría
 * independiente ni verificación operativa.
 */

import { createHash } from "node:crypto";

import {
  canonicalDigest,
  canonicalJson,
  requireFinite,
  requireRecord,
  requireString,
} from "./canonical-json.ts";

export const LATAMV_CANON_CODE = "CANON-EOC-TAMV-GOVERNANCE-2026-V1.0" as const;
export const LATAMV_LEGITIMACY_SCHEMA = "TAMV-LATAMV-LEGITIMACY-V1" as const;
export const LATAMV_PACK_EVALUATION_SCHEMA = "TAMV-LATAMV-PACK-V1" as const;
export const LATAMV_TPG_SCHEMA = "TAMV-LATAMV-TPG-V1" as const;
export const LATAMV_TJG_SCHEMA = "TAMV-LATAMV-TJG-V1" as const;

export const LATAMV_LIMITS = {
  grantsAuthority: false,
  legalCompliance: "UNVERIFIED",
  operationalVerification: "UNVERIFIED",
  localVerification: "AUTOMATED_TESTED",
} as const;

/* -------------------------------------------------------------------------- */
/* 1. Ecuación de legitimidad de 8 factores                                   */
/* -------------------------------------------------------------------------- */

/**
 * Legitimacy = Identity × Authority × Policy × Evidence × Execution ×
 *              Traceability × Governance × Human Oversight
 *
 * Un solo factor en 0 colapsa el producto a DENY. Cada factor exige prueba
 * propia (`present === true` y `evidenceRef` no vacío): un booleano auto-concedido
 * sin referencia no cuenta.
 */
export const LATAMV_LEGITIMACY_FACTORS = [
  "identity",
  "authority",
  "policy",
  "evidence",
  "execution",
  "traceability",
  "governance",
  "humanOversight",
] as const;

export type LatamvLegitimacyFactor = (typeof LATAMV_LEGITIMACY_FACTORS)[number];

export interface LatamvFactorClaim {
  present: boolean;
  evidenceRef?: string;
}

export interface LatamvLegitimacyInput {
  operationId: string;
  operationType: string;
  factors: Partial<Record<LatamvLegitimacyFactor, LatamvFactorClaim>>;
  evaluatedAt: string;
  expiresAt: string;
}

export interface LatamvLegitimacyVerdict {
  schema: typeof LATAMV_LEGITIMACY_SCHEMA;
  canon: typeof LATAMV_CANON_CODE;
  operationId: string;
  operationType: string;
  verdict: "ALLOW" | "DENY";
  legitimacy: 0 | 1;
  reason: string;
  missingFactors: LatamvLegitimacyFactor[];
  factors: Record<LatamvLegitimacyFactor, { present: boolean; evidenceRef: string | null }>;
  validityWindowOpen: boolean;
  evaluatedAt: string;
  expiresAt: string;
  limits: typeof LATAMV_LIMITS;
  verdictDigest: string;
}

function hasOwn(record: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function parseIsoMs(name: string, value: unknown): number {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${name}: marca ISO obligatoria`);
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`${name}: marca ISO inválida`);
  return ms;
}

function verifiedEvidenceRef(claim: unknown): string | null {
  if (claim === null || typeof claim !== "object" || Array.isArray(claim)) return null;
  const record = claim as Record<string, unknown>;
  if (!hasOwn(record, "present") || record.present !== true) return null;
  if (!hasOwn(record, "evidenceRef")) return null;
  const ref = record.evidenceRef;
  if (typeof ref !== "string") return null;
  const trimmed = ref.trim();
  if (trimmed.length === 0 || trimmed.length > 512) return null;
  return trimmed;
}

export function evaluateLatamvLegitimacy(raw: unknown): LatamvLegitimacyVerdict {
  const input = requireRecord("legitimacy", raw) as unknown as LatamvLegitimacyInput;
  const operationId = requireString("operation_id", input.operationId, 128);
  const operationType = requireString("operation_type", input.operationType, 128);
  const evaluatedMs = parseIsoMs("evaluated_at", input.evaluatedAt);
  const expiresMs = parseIsoMs("expires_at", input.expiresAt);

  const factorsIn = requireRecord("factors", input.factors);
  const known = new Set<string>(LATAMV_LEGITIMACY_FACTORS);
  for (const key of Object.keys(factorsIn)) {
    if (!known.has(key)) {
      throw new Error(`factors: clave desconocida ${key.slice(0, 64)}`);
    }
  }

  const factors = {} as LatamvLegitimacyVerdict["factors"];
  const missing: LatamvLegitimacyFactor[] = [];
  for (const name of LATAMV_LEGITIMACY_FACTORS) {
    const ref = hasOwn(factorsIn, name) ? verifiedEvidenceRef(factorsIn[name]) : null;
    factors[name] = { present: ref !== null, evidenceRef: ref };
    if (ref === null) missing.push(name);
  }

  const validityWindowOpen = expiresMs > evaluatedMs;
  let reason: string;
  if (missing.length > 0) {
    reason = `DEFAULT=DENY: factores ausentes o sin evidencia: ${missing.join(", ")}.`;
  } else if (!validityWindowOpen) {
    reason = "DEFAULT=DENY: ventana de vigencia cerrada o inválida.";
  } else {
    reason = "Los ocho factores de legitimidad están presentes con evidencia y vigencia.";
  }

  const allowed = missing.length === 0 && validityWindowOpen;
  const body = {
    schema: LATAMV_LEGITIMACY_SCHEMA,
    canon: LATAMV_CANON_CODE,
    operationId,
    operationType,
    verdict: (allowed ? "ALLOW" : "DENY") as "ALLOW" | "DENY",
    legitimacy: (allowed ? 1 : 0) as 0 | 1,
    reason,
    missingFactors: missing,
    factors,
    validityWindowOpen,
    evaluatedAt: input.evaluatedAt,
    expiresAt: input.expiresAt,
    limits: LATAMV_LIMITS,
  };
  return {
    ...body,
    verdictDigest: canonicalDigest("TAMV-LATAMV-LEGITIMACY-VERDICT-V1", body),
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Ocho controles universales y Jurisdictional Packs                       */
/* -------------------------------------------------------------------------- */

export const LATAMV_CONTROL_IDS = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"] as const;
export type LatamvControlId = (typeof LATAMV_CONTROL_IDS)[number];

export interface LatamvUniversalControl {
  readonly id: LatamvControlId;
  readonly name: string;
  readonly purpose: string;
}

export const LATAMV_UNIVERSAL_CONTROLS: readonly LatamvUniversalControl[] = [
  { id: "C1", name: "Evaluación de Riesgos", purpose: "Clasificar y documentar el riesgo antes de operar." },
  { id: "C2", name: "Supervisión Humana", purpose: "Mantener agencia y revisión humana verificable." },
  { id: "C3", name: "Transparencia", purpose: "Declarar propósito, límites y naturaleza del sistema." },
  { id: "C4", name: "Trazabilidad y Logs", purpose: "Registrar decisiones y evidencia en cadena verificable." },
  { id: "C5", name: "Protección de Datos", purpose: "Minimización, consentimiento y resguardo de datos personales." },
  { id: "C6", name: "Integridad de la Información", purpose: "Prevenir desinformación y afirmaciones no respaldadas." },
  { id: "C7", name: "No Discriminación", purpose: "Evaluar y mitigar sesgos y trato inequitativo." },
  { id: "C8", name: "Ciberseguridad", purpose: "Proteger integridad, disponibilidad y confidencialidad." },
] as const;

export const LATAMV_JURISDICTIONS = ["EU", "US", "CN", "LATAM", "SV"] as const;
export type LatamvJurisdiction = (typeof LATAMV_JURISDICTIONS)[number];

export interface LatamvJurisdictionPack {
  readonly id: LatamvJurisdiction;
  readonly label: string;
  readonly requiredControls: readonly LatamvControlId[];
  /** Artefactos declarados por el pack; su mera presencia no prueba conformidad legal. */
  readonly declaredArtifacts: readonly string[];
  readonly declaredBasis: readonly string[];
}

const ALL_CONTROLS: readonly LatamvControlId[] = LATAMV_CONTROL_IDS;

export const LATAMV_JURISDICTIONAL_PACKS: Readonly<Record<LatamvJurisdiction, LatamvJurisdictionPack>> = {
  EU: {
    id: "EU",
    label: "Unión Europea",
    requiredControls: ALL_CONTROLS,
    declaredArtifacts: ["ce-conformity-dossier", "gpai-threshold-record"],
    declaredBasis: [
      "EU AI Act (Reg. 2024/1689 + ómnibus): Arts. 5, 9, 10, 12, 13, 14, 15, 50",
      "GDPR y marcado CE para sistemas de alto riesgo (Anexo III/I)",
    ],
  },
  US: {
    id: "US",
    label: "Estados Unidos",
    requiredControls: ALL_CONTROLS,
    declaredArtifacts: ["nist-ai-rmf-profile"],
    declaredBasis: ["NIST AI RMF 1.0: MAP / MEASURE / MANAGE / GOVERN"],
  },
  CN: {
    id: "CN",
    label: "China",
    requiredControls: ALL_CONTROLS,
    declaredArtifacts: ["cac-algorithm-registration", "synthetic-content-watermark"],
    declaredBasis: [
      "China CAC: registro de algoritmos y marcado de contenido sintético",
      "Control humano, transparencia y trazabilidad declarados",
    ],
  },
  LATAM: {
    id: "LATAM",
    label: "Latinoamérica",
    requiredControls: ALL_CONTROLS,
    declaredArtifacts: ["latam-impact-assessment"],
    declaredBasis: [
      "LFPDPPP (México)",
      "PL 2338/2023 (Brasil)",
      "Ley de IA, Boletín 16821-19 (Chile)",
      "Criterios AESIA (España)",
    ],
  },
  SV: {
    id: "SV",
    label: "El Salvador",
    requiredControls: ALL_CONTROLS,
    declaredArtifacts: ["sv-crypto-verification-receipt"],
    declaredBasis: ["Comprobantes cripto-verificables adaptados al entorno regulatorio de El Salvador"],
  },
};

export interface LatamvControlEvidence {
  passed: boolean;
  evidenceRef: string;
}

export interface LatamvPackInput {
  pack: string;
  controls: Partial<Record<LatamvControlId, LatamvControlEvidence>>;
  artifacts: string[];
}

export interface LatamvPackEvaluation {
  schema: typeof LATAMV_PACK_EVALUATION_SCHEMA;
  canon: typeof LATAMV_CANON_CODE;
  pack: LatamvJurisdiction;
  verdict: "ALLOW" | "DENY";
  missingControls: LatamvControlId[];
  failedControls: LatamvControlId[];
  missingArtifacts: string[];
  declaredArtifacts: readonly string[];
  controlEvidence: Record<string, { passed: boolean; evidenceRef: string | null }>;
  certifiesCompliance: false;
  requiresIndependentAudit: true;
  limits: typeof LATAMV_LIMITS;
  evaluationDigest: string;
}

export function evaluateLatamvPack(raw: unknown): LatamvPackEvaluation {
  const input = requireRecord("pack_input", raw) as unknown as LatamvPackInput;
  const packId = requireString("pack", input.pack, 16);
  if (!(LATAMV_JURISDICTIONS as readonly string[]).includes(packId)) {
    throw new Error(`pack: jurisdicción desconocida ${packId}`);
  }
  const pack = LATAMV_JURISDICTIONAL_PACKS[packId as LatamvJurisdiction];

  const controlsIn = requireRecord("controls", input.controls);
  const known = new Set<string>(LATAMV_CONTROL_IDS);
  for (const key of Object.keys(controlsIn)) {
    if (!known.has(key)) throw new Error(`controls: control desconocido ${key.slice(0, 16)}`);
  }

  const missingControls: LatamvControlId[] = [];
  const failedControls: LatamvControlId[] = [];
  const controlEvidence: Record<string, { passed: boolean; evidenceRef: string | null }> = {};
  for (const id of LATAMV_CONTROL_IDS) {
    if (!pack.requiredControls.includes(id)) continue;
    if (!hasOwn(controlsIn, id)) {
      missingControls.push(id);
      continue;
    }
    const rawClaim = controlsIn[id];
    const claim = rawClaim !== null && typeof rawClaim === "object" && !Array.isArray(rawClaim)
      ? (rawClaim as Record<string, unknown>)
      : null;
    const ref = claim && hasOwn(claim, "evidenceRef") && typeof claim.evidenceRef === "string"
      ? claim.evidenceRef.trim()
      : "";
    controlEvidence[id] = { passed: claim?.passed === true && ref.length > 0, evidenceRef: ref.length > 0 ? ref : null };
    if (claim?.passed !== true || ref.length === 0) failedControls.push(id);
  }

  const artifactsIn = input.artifacts;
  if (!Array.isArray(artifactsIn) || artifactsIn.some((item) => typeof item !== "string" || item.trim().length === 0)) {
    throw new Error("artifacts: arreglo de cadenas no vacías obligatorio");
  }
  const artifacts = new Set(artifactsIn.map((item) => item.trim()));
  const missingArtifacts = pack.declaredArtifacts.filter((artifact) => !artifacts.has(artifact));

  const allowed = missingControls.length === 0
    && failedControls.length === 0
    && missingArtifacts.length === 0;
  const body = {
    schema: LATAMV_PACK_EVALUATION_SCHEMA,
    canon: LATAMV_CANON_CODE,
    pack: pack.id,
    verdict: (allowed ? "ALLOW" : "DENY") as "ALLOW" | "DENY",
    missingControls,
    failedControls,
    missingArtifacts,
    declaredArtifacts: pack.declaredArtifacts,
    controlEvidence,
    certifiesCompliance: false as const,
    requiresIndependentAudit: true as const,
    limits: LATAMV_LIMITS,
  };
  return {
    schema: body.schema,
    canon: body.canon,
    pack: body.pack,
    verdict: body.verdict,
    missingControls: body.missingControls,
    failedControls: body.failedControls,
    missingArtifacts: body.missingArtifacts,
    declaredArtifacts: body.declaredArtifacts,
    controlEvidence: body.controlEvidence,
    certifiesCompliance: body.certifiesCompliance,
    requiresIndependentAudit: body.requiresIndependentAudit,
    limits: body.limits,
    evaluationDigest: canonicalDigest("TAMV-LATAMV-PACK-EVALUATION-V1", body),
  };
}

/* -------------------------------------------------------------------------- */
/* 3. TJG — higiene determinista de PII por patrones                          */
/* -------------------------------------------------------------------------- */

export type TjgJson = null | boolean | number | string | TjgJson[] | { [key: string]: TjgJson };

export type TjgPiiKind = "email" | "curp" | "card" | "phone";

export interface TjgSanitizationResult {
  schema: typeof LATAMV_TJG_SCHEMA;
  payload: TjgJson;
  redactions: Array<{ kind: TjgPiiKind; token: string }>;
  counts: Record<TjgPiiKind, number>;
  mode: "pattern-redaction";
  fullAstRedaction: false;
  legalCompliance: "UNVERIFIED";
}

const TJG_MAX_DEPTH = 16;
const TJG_MAX_NODES = 5000;
const TJG_MAX_STRING = 10_000;
const TJG_MAX_KEYS = 500;
const TJG_FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

// Un solo patrón combinado: cada match se reemplaza por un token genérico.
// No sustituye un parser AST completo ni detecta PII no estructurada (nombres).
const TJG_PII_PATTERN = /(?<email>[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})|(?<curp>\b[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d\b)|(?<card>\b(?:\d[ -]?){12,18}\d\b)|(?<phone>\+\d{1,3}(?:[ .-]?\d){6,14}\b)/giu;

interface TjgState {
  nodes: number;
  tokens: number;
  counts: Record<TjgPiiKind, number>;
  redactions: Array<{ kind: TjgPiiKind; token: string }>;
}

function piiKindOf(match: RegExpExecArray): TjgPiiKind | null {
  const groups = match.groups;
  if (!groups) return null;
  if (groups.email !== undefined) return "email";
  if (groups.curp !== undefined) return "curp";
  if (groups.card !== undefined) return "card";
  if (groups.phone !== undefined) return "phone";
  return null;
}

function sanitizeString(value: string, state: TjgState): string {
  if (value.length > TJG_MAX_STRING) throw new Error("TJG_LIMIT: cadena excede el máximo permitido");
  TJG_PII_PATTERN.lastIndex = 0;
  const out: string[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = TJG_PII_PATTERN.exec(value)) !== null) {
    const kind = piiKindOf(match);
    if (kind === null) continue;
    out.push(value.slice(cursor, match.index));
    state.counts[kind] += 1;
    state.tokens += 1;
    const token = `${kind}_${state.counts[kind]}`;
    state.redactions.push({ kind, token });
    out.push(token);
    cursor = match.index + match[0].length;
  }
  out.push(value.slice(cursor));
  return out.join("");
}

function containsPii(value: string): boolean {
  TJG_PII_PATTERN.lastIndex = 0;
  const found = TJG_PII_PATTERN.test(value);
  TJG_PII_PATTERN.lastIndex = 0;
  return found;
}

function sanitizeValue(value: unknown, depth: number, state: TjgState): TjgJson {
  state.nodes += 1;
  if (state.nodes > TJG_MAX_NODES) throw new Error("TJG_LIMIT: demasiados nodos");
  if (depth > TJG_MAX_DEPTH) throw new Error("TJG_LIMIT: profundidad excedida");

  if (value === null) return null;
  if (typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("TJG_VALUE: número no finito");
    return value;
  }
  if (typeof value === "string") return sanitizeString(value, state);
  if (Array.isArray(value)) {
    if (value.length > TJG_MAX_NODES) throw new Error("TJG_LIMIT: arreglo excede el máximo");
    const out: TjgJson[] = [];
    for (const item of value) out.push(sanitizeValue(item, depth + 1, state));
    return out;
  }
  if (typeof value === "object") {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("TJG_VALUE: solo objetos JSON planos");
    }
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length > TJG_MAX_KEYS) throw new Error("TJG_LIMIT: demasiadas claves");
    const out: { [key: string]: TjgJson } = {};
    for (const key of keys) {
      if (TJG_FORBIDDEN_KEYS.has(key)) throw new Error("TJG_KEY: clave prohibida");
      if (key.length > 200) throw new Error("TJG_LIMIT: clave demasiado larga");
      if (containsPii(key)) throw new Error("TJG_KEY: la clave contiene PII; use un nombre genérico");
      out[key] = sanitizeValue(record[key], depth + 1, state);
    }
    return out;
  }
  throw new Error("TJG_VALUE: tipo no soportado");
}

/**
 * Sanitiza un documento JSON para el TAMV Jurisdictional Gateway.
 * Devuelve solo tokens y conteos; nunca incluye los valores originales.
 * Ante tipo no JSON, clave con PII o límite excedido falla cerrado sin eco.
 */
export function sanitizeTjgPayload(payload: unknown): TjgSanitizationResult {
  const state: TjgState = {
    nodes: 0,
    tokens: 0,
    counts: { email: 0, curp: 0, card: 0, phone: 0 },
    redactions: [],
  };
  const sanitized = sanitizeValue(payload, 0, state);
  return {
    schema: LATAMV_TJG_SCHEMA,
    payload: sanitized,
    redactions: state.redactions,
    counts: state.counts,
    mode: "pattern-redaction",
    fullAstRedaction: false,
    legalCompliance: "UNVERIFIED",
  };
}

/* -------------------------------------------------------------------------- */
/* 4. TPG — genoma de procedencia SHA3-512                                    */
/* -------------------------------------------------------------------------- */

export interface LatamvTpgInput {
  intent: string;
  context: TjgJson;
  modelId: string;
  authorDid: string;
  timestamp: string;
}

export interface LatamvTpgRecord {
  schema: typeof LATAMV_TPG_SCHEMA;
  canon: typeof LATAMV_CANON_CODE;
  algorithm: "SHA3-512";
  tpg: string;
  authorDid: string;
  modelId: string;
  timestamp: string;
  limits: typeof LATAMV_LIMITS;
}

const TAMV_DID_PATTERN = /^did:tamv:[a-z0-9][a-z0-9:._-]{2,119}$/iu;

/**
 * TPG = SHA3-512(intent ∥ context ∥ model_id ∥ author_did ∥ timestamp).
 * La concatenación se implementa como arreglo JSON canónico con separación de
 * dominio "TAMV-TPG-V1" para evitar ambigüedad de límites entre campos.
 */
export function createLatamvTpg(raw: unknown): LatamvTpgRecord {
  const input = requireRecord("tpg", raw) as unknown as LatamvTpgInput;
  const intent = requireString("intent", input.intent, 4000);
  const modelId = requireString("model_id", input.modelId, 128);
  const authorDid = requireString("author_did", input.authorDid, 128);
  if (!TAMV_DID_PATTERN.test(authorDid)) {
    throw new Error("author_did: debe ser un DID did:tamv:* válido");
  }
  const timestamp = requireString("timestamp", input.timestamp, 64);
  const ms = Date.parse(timestamp);
  if (!Number.isFinite(ms)) throw new Error("timestamp: marca ISO inválida");
  if (!hasOwn(input, "context")) throw new Error("context: obligatorio");

  let contextCanonical: string;
  try {
    contextCanonical = canonicalJson(input.context);
  } catch {
    throw new Error("context: debe ser un valor JSON canónico");
  }
  if (contextCanonical.length > 50_000) throw new Error("context: excede el tamaño máximo");

  const material = canonicalJson({
    domain: "TAMV-TPG-V1",
    intent,
    context: JSON.parse(contextCanonical) as unknown,
    model_id: modelId,
    author_did: authorDid,
    timestamp,
  });
  const tpg = `sha3-512:${createHash("sha3-512").update(material, "utf8").digest("hex")}`;

  return {
    schema: LATAMV_TPG_SCHEMA,
    canon: LATAMV_CANON_CODE,
    algorithm: "SHA3-512",
    tpg,
    authorDid,
    modelId,
    timestamp,
    limits: LATAMV_LIMITS,
  };
}

/* -------------------------------------------------------------------------- */
/* 5. LCM — modulación cognitiva L/E/R                                        */
/* -------------------------------------------------------------------------- */

export interface LatamvLcmVector {
  logic: number;
  empathy: number;
  resonance: number;
}

function formatCent(value: number): string {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return rounded.toFixed(2);
}

/**
 * Formatea el encabezado canónico `[TAMV LCM L=0.85 E=0.60 R=0.95]`.
 * Cada dimensión debe ser un número finito en [0,1]; se redondea a dos decimales.
 */
export function formatLatamvLcmHeader(raw: unknown): string {
  const vector = requireRecord("lcm", raw) as unknown as LatamvLcmVector;
  const l = requireFinite("logic", vector.logic);
  const e = requireFinite("empathy", vector.empathy);
  const r = requireFinite("resonance", vector.resonance);
  for (const [name, value] of [["logic", l], ["empathy", e], ["resonance", r]] as const) {
    if (value < 0 || value > 1) throw new Error(`${name}: debe estar en [0,1]`);
  }
  return `[TAMV LCM L=${formatCent(l)} E=${formatCent(e)} R=${formatCent(r)}]`;
}
