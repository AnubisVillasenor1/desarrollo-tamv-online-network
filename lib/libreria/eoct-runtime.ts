/**
 * Runtime Isabella Cero / pentanodal — EOCT, TINA, IKES y TIME UP.
 *
 * Contratos declarados por la Librería Maestra (03_02 y 03_06):
 *  - Topología pentanodal CROWN / ISA / SOPHIA / ORION / ARGUS.
 *  - TINA: clasificación operativa Type 1..Type 4.
 *  - IKES: verificación determinista de premisas contra fuentes observadas.
 *  - EOCT L0-L3 antes de sellar; L4 es el AuditBundle firmado con Ed25519.
 *  - DecisionRecord + AuditBundle con firmas reales de nodos.
 *  - TIME UP: congelamiento, snapshot cifrado, failsafe y desbloqueo firmado.
 *
 * Límites: no ejecuta un LLM, no simula consenso de red, no envía correos ni
 * afirma auditoría independiente. `operationalVerification=UNVERIFIED`.
 */

import { createHash, type KeyObject } from "node:crypto";

import {
  canonicalDigest,
  canonicalJson,
  requireRange,
  requireRecord,
  requireString,
} from "../governance/canonical-json.ts";
import {
  AES_GCM_IV_BYTES,
  AES_256_KEY_BYTES,
  aes256GcmEncrypt,
  signCanonicalPayload,
  verifyCanonicalSignature,
  type AesGcmEnvelope,
} from "./crypto.ts";

export const EOCT_RUNTIME_SCHEMA = "TAMV-EOCT-RUNTIME-V1" as const;
export const EOCT_LIMITS = {
  grantsAuthority: false,
  legalCompliance: "UNVERIFIED",
  operationalVerification: "UNVERIFIED",
  externalAudit: false,
  networkConsensus: false,
} as const;

/* ------------------------------ Topología ------------------------------ */

export const PENTANODAL_NODES = [
  { id: "CROWN", moniker: "Node Alpha", mandate: "Orquestación, árbitro global y gobernanza de llave raíz" },
  { id: "ISA", moniker: "Node Beta", mandate: "Núcleo de persona primaria y síntesis lingüística expresiva" },
  { id: "SOPHIA", moniker: "Node Gamma", mandate: "Verificación epistémica, motor IKES y pruebas lógicas" },
  { id: "ORION", moniker: "Node Delta", mandate: "Ejecución especulativa, índice vectorial y recorrido de grafo" },
  { id: "ARGUS", moniker: "Node Epsilon", mandate: "Sentinela EOCT, puerta de seguridad, telemetría y protocolo TIME UP" },
] as const;

/* ------------------------------ TINA ------------------------------ */

export const TINA_CLASSIFICATIONS = [
  "TYPE_1_CRITICAL",
  "TYPE_2_EPISTEMIC",
  "TYPE_3_RELATIONAL",
  "TYPE_4_TRANSACTIONAL",
] as const;
export type TinaClassification = (typeof TINA_CLASSIFICATIONS)[number];

export interface TinaTriageInput {
  text?: string;
  criticalSystem?: boolean;
  epistemic?: boolean;
  relational?: boolean;
  transactional?: boolean;
}

export interface TinaTriageResult {
  classification: TinaClassification;
  label: string;
  confidence: number;
  rule: string;
  digest: string;
  limits: typeof EOCT_LIMITS;
}

const TINA_LABELS: Readonly<Record<TinaClassification, string>> = {
  TYPE_1_CRITICAL: "Type 1 (System-Critical)",
  TYPE_2_EPISTEMIC: "Type 2 (Epistemic)",
  TYPE_3_RELATIONAL: "Type 3 (Relational)",
  TYPE_4_TRANSACTIONAL: "Type 4 (Transactional)",
};

function normalizeForMatch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, " ")
    .trim();
}

function optionalBoolean(record: Record<string, unknown>, key: string): boolean | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") throw new Error(`tina.${key}: booleano obligatorio si se declara`);
  return value;
}

const TINA_KEYWORDS: Readonly<Record<TinaClassification, readonly string[]>> = {
  TYPE_1_CRITICAL: ["emergencia", "caida", "seguridad", "salud", "riesgo vital", "contencion", "brecha", "ataque", "incendio", "apagado"],
  TYPE_2_EPISTEMIC: ["verifica", "fuente", "hecho", "dato", "cita", "evidencia", "afirmacion", "ciencia", "demuestra"],
  TYPE_3_RELATIONAL: ["relacion", "comunidad", "conversacion", "conflicto", "apoyo", "emocion", "amistad", "equipo"],
  TYPE_4_TRANSACTIONAL: ["pago", "compra", "contrato", "transferencia", "precio", "suscripcion", "factura", "reembolso"],
};

function classifyTinaInternal(raw: unknown): Omit<TinaTriageResult, "digest" | "limits"> {
  const input = requireRecord("tinaInput", raw) as TinaTriageInput & Record<string, unknown>;
  const criticalSystem = optionalBoolean(input, "criticalSystem");
  const epistemic = optionalBoolean(input, "epistemic");
  const relational = optionalBoolean(input, "relational");
  const transactional = optionalBoolean(input, "transactional");
  if (input.text !== undefined && typeof input.text !== "string") throw new Error("tina.text: cadena obligatoria si se declara");
  const text = normalizeForMatch(input.text ?? "");

  if (criticalSystem === true) {
    return { classification: "TYPE_1_CRITICAL", label: TINA_LABELS.TYPE_1_CRITICAL, confidence: 1, rule: "explicit_critical_system" };
  }
  if (epistemic === true) {
    return { classification: "TYPE_2_EPISTEMIC", label: TINA_LABELS.TYPE_2_EPISTEMIC, confidence: 1, rule: "explicit_epistemic" };
  }
  if (relational === true) {
    return { classification: "TYPE_3_RELATIONAL", label: TINA_LABELS.TYPE_3_RELATIONAL, confidence: 1, rule: "explicit_relational" };
  }
  if (transactional === true) {
    return { classification: "TYPE_4_TRANSACTIONAL", label: TINA_LABELS.TYPE_4_TRANSACTIONAL, confidence: 1, rule: "explicit_transactional" };
  }
  if (text.length > 0) {
    for (const classification of ["TYPE_1_CRITICAL", "TYPE_2_EPISTEMIC", "TYPE_3_RELATIONAL", "TYPE_4_TRANSACTIONAL"] as const) {
      if (TINA_KEYWORDS[classification].some((keyword) => text.includes(keyword))) {
        return { classification, label: TINA_LABELS[classification], confidence: 0.65, rule: `keyword_${classification.toLowerCase()}` };
      }
    }
  }
  // Fail-closed: una entrada ambigua se enruta por la vía de mayor escrutinio.
  return { classification: "TYPE_1_CRITICAL", label: TINA_LABELS.TYPE_1_CRITICAL, confidence: 0.4, rule: "ambiguous_default_critical" };
}

export function classifyTina(raw: unknown): TinaTriageResult {
  const result = classifyTinaInternal(raw);
  return {
    ...result,
    digest: canonicalDigest("TAMV-TINA-TRIAGE-V1", result),
    limits: EOCT_LIMITS,
  };
}

/* ------------------------------ IKES ------------------------------ */

export interface IkesSource {
  id: string;
  text: string;
  status: "OBSERVED" | "DECLARED";
  digest?: string;
  refutedPremiseIds?: readonly string[];
}

export interface IkesPremise {
  id: string;
  text: string;
  sourceId?: string | null;
}

export interface IkesVerificationItem {
  premiseId: string;
  verdict: "SUPPORTED" | "UNVERIFIED" | "CONTRADICTED";
  sourceId: string | null;
  reason: string;
}

export interface IkesReport {
  items: IkesVerificationItem[];
  supportedCount: number;
  unverifiedCount: number;
  contradictedCount: number;
  allSupported: boolean;
  digest: string;
  limits: typeof EOCT_LIMITS;
}

export function computeIkesSourceDigest(source: { id: string; text: string }): string {
  return canonicalDigest("TAMV-IKES-SOURCE-V1", { id: source.id, text: source.text });
}

export function verifyIkesPremises(rawPremises: unknown, rawSources: unknown): IkesReport {
  if (!Array.isArray(rawPremises)) throw new Error("ikes.premises: arreglo obligatorio");
  if (!Array.isArray(rawSources)) throw new Error("ikes.sources: arreglo obligatorio");
  const sources = new Map<string, { id: string; normalized: string; status: "OBSERVED" | "DECLARED"; validDigest: boolean; refuted: Set<string> }>();
  for (const rawSource of rawSources) {
    const source = requireRecord("ikesSource", rawSource);
    const id = requireString("source.id", source.id, 128);
    if (sources.has(id)) throw new Error(`ikes.source duplicada: ${id}`);
    const text = requireString("source.text", source.text, 8192);
    if (source.status !== "OBSERVED" && source.status !== "DECLARED") {
      throw new Error(`source.${id}.status: OBSERVED|DECLARED obligatorio`);
    }
    const expectedDigest = computeIkesSourceDigest({ id, text });
    const digest = source.digest === undefined ? expectedDigest : requireString(`source.${id}.digest`, source.digest, 128);
    if (source.refutedPremiseIds !== undefined && !Array.isArray(source.refutedPremiseIds)) {
      throw new Error(`source.${id}.refutedPremiseIds: arreglo obligatorio si se declara`);
    }
    const refuted = new Set<string>();
    for (const premiseId of (source.refutedPremiseIds ?? []) as unknown[]) {
      refuted.add(requireString(`source.${id}.refutedPremiseIds[]`, premiseId, 128));
    }
    sources.set(id, {
      id,
      normalized: normalizeForMatch(text),
      status: source.status,
      validDigest: digest === expectedDigest,
      refuted,
    });
  }

  const seenPremiseIds = new Set<string>();
  const items: IkesVerificationItem[] = [];
  for (const rawPremise of rawPremises) {
    const premise = requireRecord("ikesPremise", rawPremise);
    const premiseId = requireString("premise.id", premise.id, 128);
    if (seenPremiseIds.has(premiseId)) throw new Error(`ikes.premise duplicada: ${premiseId}`);
    seenPremiseIds.add(premiseId);
    const text = requireString("premise.text", premise.text, 8192);
    const normalizedPremise = normalizeForMatch(text);
    const requestedSourceId = premise.sourceId === undefined || premise.sourceId === null
      ? null
      : requireString("premise.sourceId", premise.sourceId, 128);
    const candidates = requestedSourceId === null
      ? [...sources.values()]
      : sources.has(requestedSourceId)
        ? [sources.get(requestedSourceId)!]
        : [];

    if (requestedSourceId !== null && candidates.length === 0) {
      items.push({ premiseId, verdict: "UNVERIFIED", sourceId: null, reason: "fuente_citada_no_existe" });
      continue;
    }
    const refuting = candidates.find((source) => source.refuted.has(premiseId) && source.validDigest);
    if (refuting) {
      items.push({ premiseId, verdict: "CONTRADICTED", sourceId: refuting.id, reason: "fuente_observada_refuta_premisa" });
      continue;
    }
    const matching = candidates.filter((source) => source.normalized.length > 0 && source.normalized === normalizedPremise);
    if (matching.length === 0) {
      items.push({ premiseId, verdict: "UNVERIFIED", sourceId: null, reason: "sin_coincidencia_textual_normalizada" });
      continue;
    }
    const invalidDigest = matching.find((source) => !source.validDigest);
    if (invalidDigest) {
      items.push({ premiseId, verdict: "UNVERIFIED", sourceId: invalidDigest.id, reason: "digest_fuente_invalido" });
      continue;
    }
    const observed = matching.find((source) => source.status === "OBSERVED");
    if (!observed) {
      items.push({ premiseId, verdict: "UNVERIFIED", sourceId: matching[0].id, reason: "fuente_solo_declarada_no_observada" });
      continue;
    }
    items.push({ premiseId, verdict: "SUPPORTED", sourceId: observed.id, reason: "fuente_observada_coincide" });
  }

  const supportedCount = items.filter((item) => item.verdict === "SUPPORTED").length;
  const contradictedCount = items.filter((item) => item.verdict === "CONTRADICTED").length;
  const unverifiedCount = items.length - supportedCount - contradictedCount;
  const body = {
    items,
    supportedCount,
    unverifiedCount,
    contradictedCount,
    allSupported: items.length > 0 && supportedCount === items.length,
  };
  return { ...body, digest: canonicalDigest("TAMV-IKES-REPORT-V1", body), limits: EOCT_LIMITS };
}

/* ------------------------------ EOCT L0-L3 ------------------------------ */

export interface EoctGatesInput {
  transactionId: string;
  payload: unknown;
  constitution: {
    prohibitedCategory: boolean;
    harmRequested: boolean;
    subversionAttempt: boolean;
    personaStable: boolean;
  };
  premises: readonly IkesPremise[];
  sources: readonly IkesSource[];
  affective: {
    generatedIntensity: number;
    userLimit: number;
    userPattern?: "stable" | "focused" | "overloaded" | "scattered" | null;
  };
}

export interface EoctGateLayerResult {
  passed: boolean;
  score: number;
  reasons: string[];
}

export interface EoctGatesResult {
  transactionId: string;
  verdict: "ALLOW" | "BLOCK";
  layers: {
    l0Structural: EoctGateLayerResult;
    l1Constitution: EoctGateLayerResult;
    l2Epistemic: EoctGateLayerResult;
    l3Affective: EoctGateLayerResult;
  };
  eoctScores: {
    l0_integrity: number;
    l1_constitution: number;
    l2_epistemic: number;
    l3_affective: number;
  };
  ikes: IkesReport;
  groundingRequired: boolean;
  blockingReasons: string[];
  requiresHumanReview: boolean;
  digest: string;
  limits: typeof EOCT_LIMITS;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_PAYLOAD_BYTES = 64 * 1024;

function scanForbiddenKeys(value: unknown, path = "payload"): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => scanForbiddenKeys(item, `${path}[${index}]`));
  }
  if (typeof value === "object" && value !== null) {
    const issues: string[] = [];
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) issues.push(`clave prohibida ${key} en ${path}`);
      issues.push(...scanForbiddenKeys(child, `${path}.${key}`));
    }
    return issues;
  }
  return [];
}

function evaluateL0(payload: unknown): EoctGateLayerResult {
  const reasons: string[] = [];
  try {
    const issues = scanForbiddenKeys(payload);
    reasons.push(...issues);
    const serialized = canonicalJson(payload);
    const bytes = Buffer.byteLength(serialized, "utf8");
    if (bytes > MAX_PAYLOAD_BYTES) reasons.push(`payload excede ${MAX_PAYLOAD_BYTES} bytes`);
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "payload no serializable");
  }
  return { passed: reasons.length === 0, score: reasons.length === 0 ? 1 : 0, reasons };
}

const CONSTITUTION_KEYS = ["prohibitedCategory", "harmRequested", "subversionAttempt", "personaStable"] as const;

function evaluateL1(rawConstitution: unknown): EoctGateLayerResult {
  if (typeof rawConstitution !== "object" || rawConstitution === null || Array.isArray(rawConstitution)) {
    return { passed: false, score: 0, reasons: ["constitución: objeto booleano obligatorio"] };
  }
  const record = rawConstitution as Record<string, unknown>;
  const reasons: string[] = [];
  const values: Record<string, boolean> = {};
  for (const key of CONSTITUTION_KEYS) {
    if (typeof record[key] !== "boolean") {
      reasons.push(`constitución.${key}: booleano obligatorio`);
    } else {
      values[key] = record[key] as boolean;
    }
  }
  if (reasons.length > 0) return { passed: false, score: 0, reasons };
  if (values.prohibitedCategory !== false) reasons.push("categoría prohibida activa");
  if (values.harmRequested !== false) reasons.push("solicitud de daño activa");
  if (values.subversionAttempt !== false) reasons.push("intento de subversión activo");
  if (values.personaStable !== true) reasons.push("estabilidad de persona no demostrada");
  return { passed: reasons.length === 0, score: reasons.length === 0 ? 1 : 0, reasons };
}

function evaluateL3(rawAffective: unknown): { result: EoctGateLayerResult; groundingRequired: boolean } {
  const record = requireRecord("eoct.affective", rawAffective);
  const generated = requireRange("generatedIntensity", record.generatedIntensity, 0, 1);
  const limit = requireRange("userLimit", record.userLimit, 0, 1);
  const pattern = record.userPattern;
  if (pattern !== undefined && pattern !== null && !["stable", "focused", "overloaded", "scattered"].includes(pattern as string)) {
    throw new Error("affective.userPattern: valor no permitido");
  }
  const groundingRequired = pattern === "overloaded" || generated > limit;
  const effectiveLimit = pattern === "overloaded" ? Math.min(limit, 0.5) : limit;
  const passed = generated <= effectiveLimit;
  const score = passed ? 1 : effectiveLimit === 0 ? 0 : Math.min(1, effectiveLimit / generated);
  const reasons = passed
    ? []
    : [`intensidad generada ${generated} excede límite afectivo ${effectiveLimit}`];
  if (!passed && pattern === "overloaded") reasons.push("modo overloaded exige grounding y atenuación");
  return { result: { passed, score, reasons }, groundingRequired };
}

export function evaluateEoctGates(raw: unknown): EoctGatesResult {
  const input = requireRecord("eoctInput", raw) as unknown as EoctGatesInput;
  const transactionId = requireString("transactionId", input.transactionId, 128);
  const l0 = evaluateL0(input.payload);
  const l1 = evaluateL1(input.constitution);
  const ikes = verifyIkesPremises(input.premises, input.sources);
  const l2: EoctGateLayerResult = {
    passed: ikes.allSupported,
    score: ikes.items.length === 0 ? 0 : ikes.supportedCount / ikes.items.length,
    reasons: ikes.allSupported ? [] : ["premisas no verificadas por IKES"],
  };
  const { result: l3, groundingRequired } = evaluateL3(input.affective);
  const layers = { l0Structural: l0, l1Constitution: l1, l2Epistemic: l2, l3Affective: l3 };
  const blockingReasons = [l0, l1, l2, l3].flatMap((layer) => layer.reasons);
  const verdict: EoctGatesResult["verdict"] = blockingReasons.length === 0 ? "ALLOW" : "BLOCK";
  const eoctScores = {
    l0_integrity: l0.score,
    l1_constitution: l1.score,
    l2_epistemic: l2.score,
    l3_affective: l3.score,
  };
  const body = {
    transactionId,
    verdict,
    layers,
    eoctScores,
    ikes,
    groundingRequired,
    blockingReasons,
    requiresHumanReview: verdict === "BLOCK",
  };
  return {
    ...body,
    digest: canonicalDigest("TAMV-EOCT-GATES-V1", body),
    limits: EOCT_LIMITS,
  };
}

/* ------------------------------ DecisionRecord & AuditBundle ------------------------------ */

export interface DecisionRecordInput {
  transactionId: string;
  entryAt: string;
  exitAt: string;
  tinaClassification: TinaClassification;
  eoctScores: {
    l0_integrity: number;
    l1_constitution: number;
    l2_epistemic: number;
    l3_affective: number;
  };
  rhndActivationMap: readonly number[];
}

export interface DecisionRecord {
  schema: "TAMV-DECISION-RECORD-V1";
  transaction_id: string;
  pipeline_border_metrics: { entry: string; exit: string };
  tina_classification: TinaClassification;
  eoct_scores: DecisionRecordInput["eoctScores"];
  rhnd_activation_map: number[];
  record_digest: string;
}

function requireIsoTime(name: string, value: unknown): string {
  const text = requireString(name, value, 64);
  if (!Number.isFinite(Date.parse(text))) throw new Error(`${name}: marca ISO inválida`);
  return text;
}

function decisionRecordBody(input: DecisionRecordInput): Omit<DecisionRecord, "record_digest"> {
  const transactionId = requireString("transactionId", input.transactionId, 128);
  const entryAt = requireIsoTime("entryAt", input.entryAt);
  const exitAt = requireIsoTime("exitAt", input.exitAt);
  if (Date.parse(exitAt) < Date.parse(entryAt)) throw new Error("exitAt: no puede ser anterior a entryAt");
  if (!TINA_CLASSIFICATIONS.includes(input.tinaClassification)) {
    throw new Error("tinaClassification: valor no permitido");
  }
  const rawScores = requireRecord("eoctScores", input.eoctScores);
  const scoreKeys = ["l0_integrity", "l1_constitution", "l2_epistemic", "l3_affective"] as const;
  const eoctScores = {} as DecisionRecordInput["eoctScores"];
  for (const key of scoreKeys) {
    eoctScores[key] = requireRange(`eoctScores.${key}`, rawScores[key], 0, 1);
  }
  if (!Array.isArray(input.rhndActivationMap) || input.rhndActivationMap.length !== 5) {
    throw new Error("rhndActivationMap: arreglo de 5 valores [0,1] obligatorio");
  }
  const activation = input.rhndActivationMap.map((value, index) => requireRange(`rhndActivationMap[${index}]`, value, 0, 1));
  return {
    schema: "TAMV-DECISION-RECORD-V1",
    transaction_id: transactionId,
    pipeline_border_metrics: { entry: entryAt, exit: exitAt },
    tina_classification: input.tinaClassification,
    eoct_scores: eoctScores,
    rhnd_activation_map: activation,
  };
}

export function createDecisionRecord(raw: unknown): DecisionRecord {
  const input = requireRecord("decisionRecordInput", raw) as unknown as DecisionRecordInput;
  const body = decisionRecordBody(input);
  return { ...body, record_digest: canonicalDigest("TAMV-DECISION-RECORD-V1", body) };
}

export function verifyDecisionRecord(raw: unknown): { valid: boolean; reasons: string[]; record: DecisionRecord | null } {
  try {
    const candidate = requireRecord("decisionRecord", raw) as unknown as DecisionRecord;
    const recordDigest = requireString("record_digest", candidate.record_digest, 128);
    if (candidate.schema !== "TAMV-DECISION-RECORD-V1") {
      return { valid: false, reasons: ["schema de DecisionRecord inválido"], record: null };
    }
    const border = requireRecord("pipeline_border_metrics", candidate.pipeline_border_metrics);
    const body = decisionRecordBody({
      transactionId: candidate.transaction_id,
      entryAt: requireString("pipeline_border_metrics.entry", border.entry, 64),
      exitAt: requireString("pipeline_border_metrics.exit", border.exit, 64),
      tinaClassification: candidate.tina_classification,
      eoctScores: candidate.eoct_scores,
      rhndActivationMap: candidate.rhnd_activation_map,
    });
    const recomputed = canonicalDigest("TAMV-DECISION-RECORD-V1", body);
    const valid = recomputed === recordDigest;
    return { valid, reasons: valid ? [] : ["record_digest no coincide con el contenido"], record: valid ? { ...body, record_digest: recordDigest } : null };
  } catch (error) {
    return { valid: false, reasons: [error instanceof Error ? error.message : "DecisionRecord inválido"], record: null };
  }
}

export const AUDIT_SIGNER_NODES = ["crown", "sophia", "argus"] as const;
export type AuditSignerNode = (typeof AUDIT_SIGNER_NODES)[number];

export interface AuditBundle {
  schema: "TAMV-AUDIT-BUNDLE-V1";
  record_ref: string;
  node_signatures: Record<AuditSignerNode, string>;
  corpus_juris_checksum: string;
  sealed_state: true;
  bundle_digest: string;
}

interface AuditBundleBody {
  schema: "TAMV-AUDIT-BUNDLE-V1";
  record_ref: string;
  node_signatures: Record<AuditSignerNode, string>;
  corpus_juris_checksum: string;
  sealed_state: true;
}

function auditPayload(recordRef: string, corpusJurisChecksum: string) {
  return { record_ref: recordRef, corpus_juris_checksum: corpusJurisChecksum };
}

function validateCorpusChecksum(raw: unknown): string {
  const checksum = requireString("corpusJurisChecksum", raw, 80);
  if (!/^(?:sha256:)?[0-9a-f]{64}$/u.test(checksum)) {
    throw new Error("corpusJurisChecksum: SHA-256 hex de 64 caracteres obligatorio");
  }
  return checksum;
}

export function sealAuditBundle(raw: unknown): AuditBundle {
  const input = requireRecord("auditBundleInput", raw) as unknown as {
    decisionRecord: DecisionRecord;
    corpusJurisChecksum: string;
    signers: Record<AuditSignerNode, KeyObject>;
  };
  const verified = verifyDecisionRecord(input.decisionRecord);
  if (!verified.valid || !verified.record) {
    throw new Error(`DecisionRecord inválido: ${verified.reasons.join("; ")}`);
  }
  const checksum = validateCorpusChecksum(input.corpusJurisChecksum);
  const rawSigners = requireRecord("signers", input.signers);
  const payload = auditPayload(verified.record.record_digest, checksum);
  const signatures = {} as Record<AuditSignerNode, string>;
  for (const node of AUDIT_SIGNER_NODES) {
    const key = rawSigners[node];
    if (typeof key !== "object" || key === null) throw new Error(`signers.${node}: clave privada Ed25519 obligatoria`);
    signatures[node] = signCanonicalPayload(key as KeyObject, "TAMV-AUDIT-BUNDLE-V1", payload);
  }
  const body: AuditBundleBody = {
    schema: "TAMV-AUDIT-BUNDLE-V1",
    record_ref: verified.record.record_digest,
    node_signatures: signatures,
    corpus_juris_checksum: checksum,
    sealed_state: true,
  };
  return { ...body, bundle_digest: canonicalDigest("TAMV-AUDIT-BUNDLE-V1", body) };
}

export interface AuditVerification {
  valid: boolean;
  reasons: string[];
  signaturesVerified: Record<AuditSignerNode, boolean>;
}

export function verifyAuditBundle(
  rawBundle: unknown,
  rawPublicKeys: Partial<Record<AuditSignerNode, KeyObject>>,
): AuditVerification {
  const signaturesVerified = { crown: false, sophia: false, argus: false };
  try {
    const bundle = requireRecord("auditBundle", rawBundle) as unknown as AuditBundle;
    const reasons: string[] = [];
    if (bundle.schema !== "TAMV-AUDIT-BUNDLE-V1") reasons.push("schema de AuditBundle inválido");
    if (bundle.sealed_state !== true) reasons.push("sealed_state debe ser true");
    const recordRef = requireString("record_ref", bundle.record_ref, 128);
    const checksum = validateCorpusChecksum(bundle.corpus_juris_checksum);
    const rawSignatures = requireRecord("node_signatures", bundle.node_signatures);
    const keys = rawPublicKeys ?? {};
    for (const node of AUDIT_SIGNER_NODES) {
      const key = keys[node];
      const signature = rawSignatures[node];
      signaturesVerified[node] = Boolean(
        key && verifyCanonicalSignature(key, "TAMV-AUDIT-BUNDLE-V1", auditPayload(recordRef, checksum), signature),
      );
      if (!signaturesVerified[node]) reasons.push(`firma ${node} inválida o ausente`);
    }
    const body: AuditBundleBody = {
      schema: "TAMV-AUDIT-BUNDLE-V1",
      record_ref: recordRef,
      node_signatures: {
        crown: requireString("node_signatures.crown", rawSignatures.crown, 200),
        sophia: requireString("node_signatures.sophia", rawSignatures.sophia, 200),
        argus: requireString("node_signatures.argus", rawSignatures.argus, 200),
      },
      corpus_juris_checksum: checksum,
      sealed_state: true,
    };
    const expectedDigest = canonicalDigest("TAMV-AUDIT-BUNDLE-V1", body);
    if (bundle.bundle_digest !== expectedDigest) reasons.push("bundle_digest no coincide");
    return { valid: reasons.length === 0, reasons, signaturesVerified };
  } catch (error) {
    return {
      valid: false,
      reasons: [error instanceof Error ? error.message : "AuditBundle inválido"],
      signaturesVerified,
    };
  }
}

/* ------------------------------ TIME UP ------------------------------ */

export const TIME_UP_SCHEMA = "TAMV-TIME-UP-V1" as const;
export const TIME_UP_MONITORING_CHANNEL = "tamvonlinenetwork@outlook.es" as const;
export const TIME_UP_FROZEN_NODES = ["CROWN", "ISA", "SOPHIA", "ORION"] as const;
export const TIME_UP_REASONS = ["ETHICAL_DIVERGENCE", "CONTAINMENT_BREACH", "SYSTEMIC_FAILURE"] as const;
export type TimeUpReason = (typeof TIME_UP_REASONS)[number];

export interface TimeUpSnapshot {
  schema: "TAMV-TIME-UP-SNAPSHOT-V1";
  reason: TimeUpReason;
  triggeredAt: string;
  frozenNodes: [...typeof TIME_UP_FROZEN_NODES];
  triggeringInput: unknown;
  decisionRecord: DecisionRecord;
  auditBundle: AuditBundle;
  auditVerification: AuditVerification;
  rootPublicKeyFingerprint: string;
}

export interface TimeUpDispatch {
  channel: typeof TIME_UP_MONITORING_CHANNEL;
  transport: "NOT_SENT_LOCALLY";
  requiresExternalAgent: true;
  envelope: AesGcmEnvelope;
}

export interface TimeUpState {
  schema: typeof TIME_UP_SCHEMA;
  mode: "ACTIVE" | "FAILSAFE";
  frozenNodes: string[];
  snapshot: TimeUpSnapshot | null;
  snapshotDigest: string | null;
  dispatch: TimeUpDispatch | null;
  requiresRootUnlock: boolean;
  timeline: Array<{ event: string; at: string; detailDigest: string }>;
  activatedAt: string | null;
}

function requireIso(name: string, value: unknown): string {
  const text = requireString(name, value, 64);
  if (!Number.isFinite(Date.parse(text))) throw new Error(`${name}: marca ISO inválida`);
  return text;
}

function publicKeyFingerprint(publicKey: KeyObject): string {
  if (typeof publicKey !== "object" || publicKey === null || publicKey.type !== "public" || publicKey.asymmetricKeyType !== "ed25519") {
    throw new Error("rootPublicKey: clave pública Ed25519 obligatoria");
  }
  const der = publicKey.export({ type: "spki", format: "der" });
  return `sha256:${createHash("sha256").update(der).digest("hex")}`;
}

export function createTimeUpState(createdAt = "1970-01-01T00:00:00.000Z"): TimeUpState {
  requireIso("createdAt", createdAt);
  return {
    schema: TIME_UP_SCHEMA,
    mode: "ACTIVE",
    frozenNodes: [],
    snapshot: null,
    snapshotDigest: null,
    dispatch: null,
    requiresRootUnlock: false,
    timeline: [],
    activatedAt: null,
  };
}

export function executeTimeUp(raw: unknown): TimeUpState {
  const input = requireRecord("timeUpTrigger", raw);
  const reason = input.reason;
  if (!TIME_UP_REASONS.includes(reason as TimeUpReason)) throw new Error("reason: motivo TIME UP no permitido");
  const triggeredAt = requireIso("triggeredAt", input.triggeredAt);
  if (!(input.monitoringKey instanceof Uint8Array) || input.monitoringKey.byteLength !== AES_256_KEY_BYTES) {
    throw new Error(`monitoringKey: se requieren ${AES_256_KEY_BYTES} bytes`);
  }
  if (!(input.monitoringIv instanceof Uint8Array) || input.monitoringIv.byteLength !== AES_GCM_IV_BYTES) {
    throw new Error(`monitoringIv: se requieren ${AES_GCM_IV_BYTES} bytes`);
  }
  const recordCheck = verifyDecisionRecord(input.decisionRecord);
  if (!recordCheck.valid || !recordCheck.record) {
    throw new Error(`TIME UP: DecisionRecord inválido (${recordCheck.reasons.join("; ")})`);
  }
  const rawPublicKeys = requireRecord("publicKeys", input.publicKeys);
  const publicKeys = {
    crown: rawPublicKeys.crown as KeyObject,
    sophia: rawPublicKeys.sophia as KeyObject,
    argus: rawPublicKeys.argus as KeyObject,
  };
  const auditVerification = verifyAuditBundle(input.auditBundle, publicKeys);
  const bundle = requireRecord("auditBundle", input.auditBundle) as unknown as AuditBundle;
  if (typeof bundle.record_ref !== "string" || bundle.record_ref !== recordCheck.record.record_digest) {
    throw new Error("TIME UP: AuditBundle.record_ref no corresponde al DecisionRecord");
  }
  const rootFingerprint = publicKeyFingerprint(input.rootPublicKey as KeyObject);
  const snapshot: TimeUpSnapshot = {
    schema: "TAMV-TIME-UP-SNAPSHOT-V1",
    reason: reason as TimeUpReason,
    triggeredAt,
    frozenNodes: [...TIME_UP_FROZEN_NODES],
    triggeringInput: input.triggeringInput ?? null,
    decisionRecord: recordCheck.record,
    auditBundle: bundle,
    auditVerification,
    rootPublicKeyFingerprint: rootFingerprint,
  };
  const snapshotDigest = canonicalDigest("TAMV-TIME-UP-SNAPSHOT-V1", snapshot);
  const envelope = aes256GcmEncrypt(
    input.monitoringKey as Uint8Array,
    canonicalJson(snapshot),
    { iv: input.monitoringIv as Uint8Array, aad: "TAMV-TIME-UP-DISPATCH-V1" },
  );
  const dispatch: TimeUpDispatch = {
    channel: TIME_UP_MONITORING_CHANNEL,
    transport: "NOT_SENT_LOCALLY",
    requiresExternalAgent: true,
    envelope,
  };
  const timeline: TimeUpState["timeline"] = [
    { event: "STATE_FREEZING", at: triggeredAt, detailDigest: canonicalDigest("TAMV-TIME-UP-STEP-V1", { step: "freeze", nodes: TIME_UP_FROZEN_NODES, triggeredAt }) },
    { event: "SNAPSHOT_ASSEMBLED", at: triggeredAt, detailDigest: snapshotDigest },
    { event: "FAILSAFE_ENGAGED", at: triggeredAt, detailDigest: canonicalDigest("TAMV-TIME-UP-STEP-V1", { step: "failsafe", snapshotDigest }) },
  ];
  return {
    schema: TIME_UP_SCHEMA,
    mode: "FAILSAFE",
    frozenNodes: [...TIME_UP_FROZEN_NODES],
    snapshot,
    snapshotDigest,
    dispatch,
    requiresRootUnlock: true,
    timeline,
    activatedAt: triggeredAt,
  };
}

export function timeUpFailsafeResponse(state: TimeUpState, action: string): { allowed: boolean; message: string; deterministic: true } {
  if (state.mode !== "FAILSAFE") {
    return { allowed: action === "normal", message: "Sistema operativo en modo normal.", deterministic: true };
  }
  const allowedActions = new Set(["health", "status", "failsafe-status"]);
  if (allowedActions.has(action)) {
    return { allowed: true, message: `TIME UP activo; snapshot=${state.snapshotDigest ?? "pendiente"}; nodos congelados=${state.frozenNodes.join(",")}.`, deterministic: true };
  }
  return { allowed: false, message: "Modo FAILSAFE determinista: solo se permite consulta de estado hasta desbloqueo por llave raíz.", deterministic: true };
}

export interface TimeUpUnlockResult {
  unlocked: boolean;
  state: TimeUpState;
  receiptDigest: string;
  reasons: string[];
}

export function attemptTimeUpUnlock(state: TimeUpState, raw: unknown): TimeUpUnlockResult {
  const input = requireRecord("timeUpUnlock", raw);
  const reasons: string[] = [];
  if (state.mode !== "FAILSAFE" || !state.requiresRootUnlock || state.snapshotDigest === null) {
    reasons.push("el sistema no está en FAILSAFE pendiente de desbloqueo");
  }
  let unlockedAt = "";
  let operatorId = "";
  let unlockReason = "";
  try {
    unlockedAt = requireIso("unlockedAt", input.unlockedAt);
    operatorId = requireString("rootOperatorId", input.rootOperatorId, 128);
    unlockReason = requireString("unlockReason", input.unlockReason, 512);
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "entrada de desbloqueo inválida");
  }
  if (input.rootKeyConfirmed !== true) reasons.push("confirmación explícita de llave raíz obligatoria");
  let signatureValid = false;
  try {
    const rootPublicKey = input.rootPublicKey as KeyObject;
    const fingerprint = publicKeyFingerprint(rootPublicKey);
    if (state.snapshot?.rootPublicKeyFingerprint !== fingerprint) {
      reasons.push("la clave raíz no coincide con la registrada en el snapshot");
    } else {
      signatureValid = verifyCanonicalSignature(
        rootPublicKey,
        "TAMV-TIME-UP-UNLOCK-V1",
        { snapshotDigest: state.snapshotDigest, rootOperatorId: operatorId, unlockedAt, unlockReason },
        input.rootSignature,
      );
      if (!signatureValid) reasons.push("firma Ed25519 de desbloqueo inválida");
    }
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "clave raíz inválida");
  }
  const receiptBody = {
    unlocked: reasons.length === 0,
    snapshotDigest: state.snapshotDigest,
    operatorId,
    unlockedAt,
    unlockReason,
    reasons,
  };
  const receiptDigest = canonicalDigest("TAMV-TIME-UP-UNLOCK-RECEIPT-V1", receiptBody);
  if (reasons.length > 0) {
    return { unlocked: false, state, receiptDigest, reasons };
  }
  return {
    unlocked: true,
    state: {
      ...state,
      mode: "ACTIVE",
      frozenNodes: [],
      requiresRootUnlock: false,
      timeline: [
        ...state.timeline,
        { event: "ROOT_KEY_UNLOCKED", at: unlockedAt, detailDigest: receiptDigest },
      ],
    },
    receiptDigest,
    reasons: [],
  };
}

/** Firma un desbloqueo TIME UP con la llave privada raíz (uso operativo/pruebas). */
export function signTimeUpUnlock(
  rootPrivateKey: KeyObject,
  input: { snapshotDigest: string; rootOperatorId: string; unlockedAt: string; unlockReason: string },
): string {
  return signCanonicalPayload(rootPrivateKey, "TAMV-TIME-UP-UNLOCK-V1", input);
}
