/**
 * Governed skill runtime implementing the Manual Maestro normative contracts:
 * TamvSkill, SkillResult, CROWN authorization, HAAL budgets, Hyper Core Turbo
 * deterministic planning and BookPI append-only evidence.
 *
 * Pure and deterministic: injected clock, injected trust material, no network,
 * no persistence, no authority grant and no claim of production verification.
 */

import { generateKeyPairSync, sign, verify as verifyEd25519, type KeyObject } from "node:crypto";
import { evaluateCrown, CROWN_VERSION, type CrownFactorName } from "../governance/crown.ts";
import {
  canonicalJson,
  compileMaestroContract,
  getMaestroItem,
  isCanonicalUtcMs,
  isSafeId,
  isSafeLabel,
  isSafeSemver,
  isSha256Digest,
  MAESTRO_BOOKPI_SCHEMA,
  MAESTRO_CROWN_VERSION,
  MAESTRO_RUNTIME_VERSION,
  MAESTRO_SCHEMA,
  MAESTRO_SKILL_RESULT_SCHEMA,
  MaestroCatalogError,
  safeCanonicalize,
  secretFinding,
  sha256Digest,
  type MaestroCatalog,
  type MaestroContract,
  type MaestroDecision,
  type MaestroEnforcement,
  type MaestroStatus,
} from "./catalog.ts";

export interface MaestroHumanApproval {
  requestHash: string;
  approver: string;
  approvedAt: string;
}

export interface MaestroInput {
  itemId: string;
  actor: string;
  action: string;
  correlationId: string;
  evaluatedAt: string;
  expiresAt: string;
  policyVersion: string;
  resource: string;
  capabilities: string[];
  revokedCapabilities?: string[];
  evidenceRef: string;
  humanApproval?: MaestroHumanApproval;
  payload: Record<string, unknown>;
}

export interface MaestroTrustContext {
  signedActor?: string;
  publicKeyPem?: string;
}

export interface MaestroBudget {
  maxCalls: number;
  maxOperations: number;
  maxCostUsd: number;
}

export interface MaestroEvidence {
  id: string;
  provenance: string;
  locator: string;
  verifier: string;
  date: string;
}

export interface MaestroAuditEvent {
  schema: typeof MAESTRO_BOOKPI_SCHEMA;
  eventId: string;
  correlationId: string;
  itemId: string;
  controlId: string;
  decision: MaestroDecision;
  errorCode: string | null;
  type: string;
  timestamp: string;
  version: string;
  resultHash: string;
  metrics: Record<string, number>;
  prevEventHash: string | null;
  eventHash: string;
}

export interface MaestroSkillResult {
  schema: typeof MAESTRO_SKILL_RESULT_SCHEMA;
  skillId: string;
  status: MaestroStatus;
  summary: string;
  data: Record<string, unknown> | null;
  evidence: MaestroEvidence[];
  warnings: string[];
  auditEvents: MaestroAuditEvent[];
  requiresHumanReview: boolean;
  resultHash: string;
  errorCode: string | null;
  grantsAuthority: false;
  operationalVerification: "UNVERIFIED";
  localVerification: "AUTOMATED_TESTED";
  contractDigest: string;
  crown: {
    version: typeof MAESTRO_CROWN_VERSION;
    verdict: string;
    missingFactors: string[];
    verdictDigest: string;
  } | null;
  metrics: Record<string, number>;
}

export interface MaestroRuntimeState {
  calls: number;
  operations: number;
  costUsd: number;
  lastEvaluatedAt: string | null;
  sequenceByKey: Map<string, number>;
  idempotencyByKey: Map<string, string>;
  bookPi: ReturnType<typeof createMaestroBookPi>;
}

export interface MaestroEvaluationOptions {
  now: string;
  state?: MaestroRuntimeState;
  trust?: MaestroTrustContext;
  budget?: MaestroBudget;
  signal?: AbortSignal;
  circuitBreaker?: { state: "closed" | "open" };
}

export interface MaestroBookPi {
  append(event: Omit<MaestroAuditEvent, "schema" | "eventId" | "eventHash" | "prevEventHash">): MaestroAuditEvent;
  list(): readonly MaestroAuditEvent[];
  head(): string | null;
  verify(): { ok: boolean; count: number; reason: string | null };
  readAfterWrite(eventId: string): boolean;
  exportRedacted(): string;
  /** Test-only fault injection to prove tamper detection. */
  injectTamperForTest(): void;
}

const MAX_METRICS = 16;
const ALLOWED_METRIC_KEYS = /^[a-z][a-z0-9_]{0,31}$/u;

function boundedMetrics(raw: Record<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of Object.keys(raw).sort().slice(0, MAX_METRICS)) {
    if (ALLOWED_METRIC_KEYS.test(key) && Number.isFinite(raw[key])) result[key] = raw[key];
  }
  return result;
}

/** Append-only hash-chained BookPI ledger with read-after-write verification. */
export function createMaestroBookPi(): MaestroBookPi {
  const events: MaestroAuditEvent[] = [];
  return {
    append(fields) {
      const prevEventHash = events.length > 0 ? events[events.length - 1].eventHash : null;
      const body = {
        schema: MAESTRO_BOOKPI_SCHEMA,
        ...fields,
        metrics: boundedMetrics(fields.metrics),
        prevEventHash,
      };
      const canonical = canonicalJson(body);
      const event = {
        ...body,
        eventId: sha256Digest(`event-id:${canonical}`),
        eventHash: sha256Digest(`event-hash:${canonical}`),
      } as MaestroAuditEvent;
      events.push(event);
      return event;
    },
    list() {
      return [...events];
    },
    head() {
      return events.length > 0 ? events[events.length - 1].eventHash : null;
    },
    verify() {
      let previous: string | null = null;
      for (const [index, event] of events.entries()) {
        if (event.schema !== MAESTRO_BOOKPI_SCHEMA) return { ok: false, count: events.length, reason: "schema" };
        if (event.prevEventHash !== previous) return { ok: false, count: events.length, reason: `chain_break:${index}` };
        const { eventId: _id, eventHash: _hash, ...body } = event;
        const expectedId = sha256Digest(`event-id:${canonicalJson(body)}`);
        if (event.eventId !== expectedId) return { ok: false, count: events.length, reason: `event_id:${index}` };
        const expectedHash = sha256Digest(`event-hash:${canonicalJson(body)}`);
        if (event.eventHash !== expectedHash) return { ok: false, count: events.length, reason: `event_hash:${index}` };
        const leak = secretFinding(canonicalJson(event));
        if (leak) return { ok: false, count: events.length, reason: `secret:${index}` };
        previous = event.eventHash;
      }
      return { ok: true, count: events.length, reason: null };
    },
    readAfterWrite(eventId) {
      return events.some((event) => event.eventId === eventId);
    },
    exportRedacted() {
      return canonicalJson(events.map((event) => ({
        eventId: event.eventId,
        correlationId: event.correlationId,
        itemId: event.itemId,
        decision: event.decision,
        errorCode: event.errorCode,
        type: event.type,
        timestamp: event.timestamp,
        version: event.version,
        resultHash: event.resultHash,
        metrics: event.metrics,
        eventHash: event.eventHash,
      })));
    },
    injectTamperForTest() {
      if (events.length > 0) {
        const index = events.length - 1;
        events[index] = { ...events[index], decision: events[index].decision === "ALLOW" ? "DENY" : "ALLOW" };
      }
    },
  };
}

export function createMaestroRuntimeState(): MaestroRuntimeState {
  return {
    calls: 0,
    operations: 0,
    costUsd: 0,
    lastEvaluatedAt: null,
    sequenceByKey: new Map(),
    idempotencyByKey: new Map(),
    bookPi: createMaestroBookPi(),
  };
}

export function maestroRequestHash(input: Omit<MaestroInput, "humanApproval">): string {
  return sha256Digest(canonicalJson({
    itemId: input.itemId,
    actor: input.actor,
    action: input.action,
    correlationId: input.correlationId,
    evaluatedAt: input.evaluatedAt,
    expiresAt: input.expiresAt,
    policyVersion: input.policyVersion,
    resource: input.resource,
    capabilities: [...input.capabilities].sort(),
    evidenceRef: input.evidenceRef,
    payload: safeCanonicalize(input.payload),
  }));
}

function resultFailure(
  contract: MaestroContract,
  input: MaestroInput | null,
  state: MaestroRuntimeState,
  now: string,
  status: MaestroStatus,
  code: string,
  summary: string,
  warnings: string[],
  metrics: Record<string, number>,
  crown: MaestroSkillResult["crown"],
  options: MaestroEvaluationOptions,
): MaestroSkillResult {
  const data = null;
  const evidence: MaestroEvidence[] = [];
  const resultHash = sha256Digest(canonicalJson({ data, evidence, policy: input?.policyVersion ?? null, code, contractDigest: contract.contractDigest }));
  const auditEvent = input && isSafeId(input.correlationId)
    ? state.bookPi.append({
        correlationId: input.correlationId,
        itemId: contract.itemId,
        controlId: contract.controlId,
        decision: status === "denied" ? "DENY" : "ESCALATE",
        errorCode: code,
        type: "maestro.control.denied",
        timestamp: now,
        version: MAESTRO_RUNTIME_VERSION,
        resultHash,
        metrics: boundedMetrics(metrics),
      })
    : null;
  return {
    schema: MAESTRO_SKILL_RESULT_SCHEMA,
    skillId: contract.itemId,
    status,
    summary,
    data,
    evidence,
    warnings,
    auditEvents: auditEvent ? [auditEvent] : [],
    requiresHumanReview: status === "escalated",
    resultHash,
    errorCode: code,
    grantsAuthority: false,
    operationalVerification: "UNVERIFIED",
    localVerification: "AUTOMATED_TESTED",
    contractDigest: contract.contractDigest,
    crown,
    metrics: boundedMetrics(metrics),
    ...(options.circuitBreaker?.state === "open" ? {} : {}),
  };
}

interface ProfileOutcome {
  ok: boolean;
  code: string;
  detail: string;
  metrics: Record<string, number>;
  duplicate?: boolean;
}

function enforceProfile(
  contract: MaestroContract,
  input: MaestroInput,
  state: MaestroRuntimeState,
  options: MaestroEvaluationOptions,
): ProfileOutcome {
  const payload = input.payload;
  const profile: MaestroEnforcement = contract.enforcement;
  const base: ProfileOutcome = { ok: true, code: "MAESTRO_OK", detail: "Control verificado localmente.", metrics: { enforcement: 1 } };

  if (profile === "capability") {
    const scopes = payload.scopes;
    const revoked = input.revokedCapabilities ?? [];
    if (revoked.includes(contract.capability)) {
      return { ...base, ok: false, code: "MAESTRO_CAPABILITY_REVOKED", detail: "Capacidad revocada." };
    }
    if (!input.capabilities.includes(contract.capability)) {
      return { ...base, ok: false, code: "MAESTRO_CAPABILITY_DENIED", detail: "Capacidad ausente." };
    }
    if (!Array.isArray(scopes) || scopes.length === 0 || scopes.length > 16) {
      return { ...base, ok: false, code: "MAESTRO_SCOPE_INVALID", detail: "Alcances ausentes o fuera de límite." };
    }
    if (scopes.some((scope) => typeof scope !== "string" || !input.capabilities.includes(scope) || scope.includes("*") || scope.startsWith("admin."))) {
      return { ...base, ok: false, code: "MAESTRO_LEAST_PRIVILEGE_VIOLATION", detail: "Alcance no autorizado." };
    }
    const proposalHash = payload.proposalHash;
    const approvalHash = payload.approvalHash;
    if (isSha256Digest(proposalHash) && isSha256Digest(approvalHash) && proposalHash === approvalHash) {
      return { ...base, ok: false, code: "MAESTRO_APPROVAL_SEPARATION", detail: "Propuesta y aprobación no separadas." };
    }
    return { ...base, metrics: { enforcement: 1, scopes: scopes.length } };
  }

  if (profile === "manifest") {
    const manifest = payload.manifest;
    if (typeof manifest !== "object" || manifest === null || Array.isArray(manifest)) {
      return { ...base, ok: false, code: "MAESTRO_MANIFEST_INVALID", detail: "Manifiesto ausente." };
    }
    const m = manifest as Record<string, unknown>;
    const allowedKeys = new Set(["schema", "id", "version", "owner", "risk", "capabilities", "dependencies", "inputSchema", "outputSchema", "reviewPolicy", "provenance"]);
    if (Object.keys(m).some((key) => !allowedKeys.has(key))) {
      return { ...base, ok: false, code: "MAESTRO_MANIFEST_UNKNOWN_FIELD", detail: "Campo desconocido en el manifiesto." };
    }
    if (
      m.schema !== "tamv.skill-manifest/v1" ||
      typeof m.id !== "string" || !/^[a-z][a-z0-9._-]{2,79}$/u.test(m.id) ||
      !isSafeSemver(m.version) ||
      typeof m.owner !== "string" || !isSafeLabel(m.owner, 80) ||
      (m.risk !== "low" && m.risk !== "medium" && m.risk !== "high") ||
      !Array.isArray(m.capabilities) || m.capabilities.length === 0 || m.capabilities.length > 32 ||
      !Array.isArray(m.dependencies) || m.dependencies.length > 64 ||
      typeof m.inputSchema !== "object" || m.inputSchema === null ||
      typeof m.outputSchema !== "object" || m.outputSchema === null ||
      typeof m.reviewPolicy !== "string" || !isSafeLabel(m.reviewPolicy, 120)
    ) {
      return { ...base, ok: false, code: "MAESTRO_MANIFEST_INVALID", detail: "Manifiesto fuera del contrato TamvSkill." };
    }
    return { ...base, metrics: { enforcement: 1, dependencies: m.dependencies.length, capabilities: m.capabilities.length } };
  }

  if (profile === "integrity") {
    const data = payload.data;
    const digest = payload.sha256;
    const verified = payload.verified;
    if (typeof data !== "string" || data.length === 0 || data.length > 4096 || !isSha256Digest(digest)) {
      return { ...base, ok: false, code: "MAESTRO_INTEGRITY_INVALID", detail: "Datos o huella inválidos." };
    }
    if (sha256Digest(data) !== digest) {
      return {
        ...base,
        ok: false,
        code: verified === true ? "MAESTRO_FORGED_VERIFIED" : "MAESTRO_DIGEST_MISMATCH",
        detail: "La huella no coincide con el contenido.",
      };
    }
    return { ...base, metrics: { enforcement: 1, bytes: data.length } };
  }

  if (profile === "signature") {
    const message = payload.message;
    const signatureBase64 = payload.signatureBase64;
    const publicKeyPem = options.trust?.publicKeyPem;
    if (
      typeof message !== "string" || message.length === 0 || message.length > 1024 ||
      typeof signatureBase64 !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/u.test(signatureBase64) ||
      signatureBase64.length > 256 || typeof publicKeyPem !== "string"
    ) {
      return { ...base, ok: false, code: "MAESTRO_SIGNATURE_MALFORMED", detail: "Firma o clave no verificables." };
    }
    let valid = false;
    try {
      valid = verifyEd25519(null, Buffer.from(message, "utf8"), Buffer.from(publicKeyPem, "utf8"), Buffer.from(signatureBase64, "base64"));
    } catch {
      valid = false;
    }
    return valid
      ? { ...base, metrics: { enforcement: 1, signatureBytes: Buffer.from(signatureBase64, "base64").length } }
      : { ...base, ok: false, code: "MAESTRO_SIGNATURE_INVALID", detail: "Firma Ed25519 inválida." };
  }

  if (profile === "secret_boundary") {
    const text = payload.text;
    if (typeof text !== "string" || text.length === 0 || text.length > 4096) {
      return { ...base, ok: false, code: "MAESTRO_SECRET_BOUNDARY", detail: "Contenido no apto para inspección." };
    }
    const finding = secretFinding({ text });
    if (finding) {
      return { ...base, ok: false, code: finding, detail: "Salida bloqueada por la puerta de secretos." };
    }
    return { ...base, metrics: { enforcement: 1, bytes: text.length } };
  }

  if (profile === "budget") {
    const requested = payload.requestedUnits;
    const limit = payload.limitUnits;
    const cost = payload.estimatedCostUsd;
    const timeoutMs = payload.timeoutMs;
    const budget = options.budget ?? { maxCalls: 1, maxOperations: contract.maxOperations, maxCostUsd: 1 };
    if (
      typeof requested !== "number" || !Number.isSafeInteger(requested) ||
      typeof limit !== "number" || !Number.isSafeInteger(limit) ||
      typeof cost !== "number" || !Number.isFinite(cost) ||
      typeof timeoutMs !== "number" || !Number.isSafeInteger(timeoutMs)
    ) {
      return { ...base, ok: false, code: "MAESTRO_BUDGET_INVALID", detail: "Presupuesto no numérico." };
    }
    if (requested < 1 || requested > limit || limit > contract.maxOperations || limit > budget.maxOperations) {
      return { ...base, ok: false, code: "MAESTRO_BUDGET_EXCEEDED", detail: "Unidades fuera del límite." };
    }
    if (cost < 0 || cost > contract.maxCostUsd || cost > budget.maxCostUsd || timeoutMs < 1 || timeoutMs > contract.timeoutMs) {
      return { ...base, ok: false, code: "MAESTRO_BUDGET_EXCEEDED", detail: "Coste o deadline fuera del límite." };
    }
    state.operations += requested;
    state.costUsd += cost;
    return { ...base, metrics: { enforcement: 1, units: requested, costMilliUsd: Math.round(cost * 1000), timeoutMs } };
  }

  if (profile === "isolation") {
    const tenant = payload.tenant;
    const boundary = payload.boundary;
    const destination = payload.destination;
    if (!isSafeId(tenant) || typeof boundary !== "string" || !/^[a-z0-9._-]{2,40}$/u.test(boundary) || typeof destination !== "string") {
      return { ...base, ok: false, code: "MAESTRO_ISOLATION_INVALID", detail: "Etiqueta de aislamiento inválida." };
    }
    const allowedLocal = destination.startsWith(`local:${boundary}/`) && destination.length <= 160 && !destination.includes("..");
    const allowedDomain = /^https:\/\/[a-z0-9-]+\.tamv\.local\/[A-Za-z0-9._/-]{1,120}$/u.test(destination) && destination.includes(`/${boundary}/`);
    if (!allowedLocal && !allowedDomain) {
      return { ...base, ok: false, code: "MAESTRO_BOUNDARY_VIOLATION", detail: "Destino fuera del límite autorizado." };
    }
    return { ...base, metrics: { enforcement: 1, boundaryLength: boundary.length } };
  }

  if (profile === "determinism") {
    const key = payload.idempotencyKey;
    const sequence = payload.sequence;
    const plan = payload.plan;
    const planHash = payload.planHash;
    if (!isSafeId(key) || typeof sequence !== "number" || !Number.isSafeInteger(sequence) || sequence < 1 || !Array.isArray(plan) || plan.length === 0 || plan.length > 24 || !isSha256Digest(planHash)) {
      return { ...base, ok: false, code: "MAESTRO_PLAN_INVALID", detail: "Plan o idempotencia inválidos." };
    }
    const steps = plan.map((step) => {
      if (typeof step !== "object" || step === null || typeof (step as Record<string, unknown>).id !== "string" || typeof (step as Record<string, unknown>).op !== "string") {
        throw new MaestroCatalogError("MAESTRO_PLAN_INVALID", "Paso del plan inválido.");
      }
      const typed = step as Record<string, string>;
      return { id: typed.id, op: typed.op };
    });
    const sorted = [...steps].sort((a, b) => a.id.localeCompare(b.id));
    if (sha256Digest(canonicalJson(sorted)) !== planHash) {
      return { ...base, ok: false, code: "MAESTRO_PLAN_DIGEST_MISMATCH", detail: "El plan no coincide con su huella determinista." };
    }
    const existingSequence = state.sequenceByKey.get(key) ?? 0;
    if (sequence <= existingSequence) {
      return { ...base, ok: false, code: "MAESTRO_SEQUENCE_OUT_OF_ORDER", detail: "Secuencia no monótona por clave." };
    }
    const existingDigest = state.idempotencyByKey.get(key);
    if (existingDigest !== undefined) {
      if (existingDigest === planHash) return { ...base, duplicate: true, metrics: { enforcement: 0, duplicate: 1, steps: sorted.length } };
      return { ...base, ok: false, code: "MAESTRO_IDEMPOTENCY_CONFLICT", detail: "Misma clave con plan distinto." };
    }
    state.sequenceByKey.set(key, sequence);
    state.idempotencyByKey.set(key, planHash);
    return { ...base, metrics: { enforcement: 1, steps: sorted.length, sequence } };
  }

  if (profile === "resilience") {
    const rollbackPlan = payload.rollbackPlan;
    const retryBudget = payload.retryBudget;
    const deadlineMs = payload.deadlineMs;
    const circuitState = payload.circuitState;
    if (typeof rollbackPlan !== "string" || !isSafeLabel(rollbackPlan, 120) || typeof retryBudget !== "number" || !Number.isSafeInteger(retryBudget) || typeof deadlineMs !== "number" || !Number.isSafeInteger(deadlineMs)) {
      return { ...base, ok: false, code: "MAESTRO_RESILIENCE_INVALID", detail: "Plan de recuperación inválido." };
    }
    if (circuitState !== "closed" && circuitState !== "half_open") {
      return { ...base, ok: false, code: "MAESTRO_CIRCUIT_OPEN", detail: "Circuit breaker abierto." };
    }
    if (options.circuitBreaker?.state === "open") {
      return { ...base, ok: false, code: "MAESTRO_CIRCUIT_OPEN", detail: "Circuit breaker abierto en el runtime." };
    }
    if (retryBudget < 0 || retryBudget > 3 || deadlineMs < 1 || deadlineMs > contract.timeoutMs) {
      return { ...base, ok: false, code: "MAESTRO_RETRY_BUDGET_EXCEEDED", detail: "Reintentos o deadline fuera de presupuesto." };
    }
    if (options.signal?.aborted) {
      return { ...base, ok: false, code: "MAESTRO_CANCELLED", detail: "Cancelación cooperativa confirmada." };
    }
    return { ...base, metrics: { enforcement: 1, retryBudget, deadlineMs } };
  }

  // evidence
  const locator = payload.locator;
  const verifier = payload.verifier;
  const sources = payload.sources;
  const sourcesDigest = payload.sourcesDigest;
  if (input.correlationId !== payload.correlationId || typeof locator !== "string" || !isSafeLabel(locator, 160) || typeof verifier !== "string" || !isSafeLabel(verifier, 80) || !Array.isArray(sources) || sources.length === 0 || sources.length > 32 || !isSha256Digest(sourcesDigest)) {
    return { ...base, ok: false, code: "MAESTRO_EVIDENCE_INVALID", detail: "Evidencia o correlación inválidas." };
  }
  const normalized = sources.map((source) => {
    if (typeof source !== "object" || source === null) {
      throw new MaestroCatalogError("MAESTRO_EVIDENCE_INVALID", "Fuente inválida.");
    }
    const s = source as Record<string, unknown>;
    if (typeof s.path !== "string" || !isSafeLabel(s.path, 160) || !isSha256Digest(s.sha256)) {
      throw new MaestroCatalogError("MAESTRO_EVIDENCE_INVALID", "Fuente sin ruta o huella válida.");
    }
    return { path: s.path, sha256: s.sha256 };
  });
  if (sha256Digest(canonicalJson(normalized)) !== sourcesDigest) {
    return { ...base, ok: false, code: "MAESTRO_EVIDENCE_DIGEST_MISMATCH", detail: "El conjunto de fuentes no coincide con su huella." };
  }
  return { ...base, metrics: { enforcement: 1, sources: normalized.length } };
}

function validateInputShape(raw: unknown): MaestroInput {
  const safe = safeCanonicalize(raw) as Record<string, unknown>;
  const error = (code: string, detail: string): never => {
    throw new MaestroCatalogError(code, detail);
  };
  if (typeof safe !== "object" || safe === null || Array.isArray(safe)) error("MAESTRO_INPUT_INVALID", "Entrada inválida.");
  const allowed = new Set(["itemId", "actor", "action", "correlationId", "evaluatedAt", "expiresAt", "policyVersion", "resource", "capabilities", "revokedCapabilities", "evidenceRef", "humanApproval", "payload"]);
  if (Object.keys(safe).some((key) => !allowed.has(key))) error("MAESTRO_INPUT_UNKNOWN_FIELD", "Campo no permitido en la entrada.");
  if (typeof safe.itemId !== "string" || !/^IT-SK-\d{3}$/u.test(safe.itemId)) error("MAESTRO_ITEM_UNKNOWN", "ID de mejora inválido.");
  if (!isSafeId(safe.actor) || !isSafeId(safe.correlationId) || !isSafeLabel(safe.action, 120) || !isSafeLabel(safe.resource, 160)) {
    error("MAESTRO_INPUT_INVALID", "Identificadores o etiquetas inválidos.");
  }
  if (!isCanonicalUtcMs(safe.evaluatedAt) || !isCanonicalUtcMs(safe.expiresAt)) error("MAESTRO_TIMESTAMP_INVALID", "Marcas ISO canónicas obligatorias.");
  if (!isSafeSemver(safe.policyVersion) || !isSha256Digest(safe.evidenceRef)) error("MAESTRO_POLICY_INVALID", "Versión de política o evidencia inválidas.");
  if (!Array.isArray(safe.capabilities) || safe.capabilities.length === 0 || safe.capabilities.length > 32 || safe.capabilities.some((item) => typeof item !== "string" || !isSafeLabel(item, 120))) {
    error("MAESTRO_CAPABILITIES_INVALID", "Lista de capacidades inválida.");
  }
  if (safe.revokedCapabilities !== undefined && (!Array.isArray(safe.revokedCapabilities) || safe.revokedCapabilities.length > 32 || safe.revokedCapabilities.some((item) => typeof item !== "string" || !isSafeLabel(item, 120)))) {
    error("MAESTRO_CAPABILITIES_INVALID", "Lista de revocaciones inválida.");
  }
  if (typeof safe.payload !== "object" || safe.payload === null || Array.isArray(safe.payload)) error("MAESTRO_PAYLOAD_INVALID", "Payload debe ser objeto.");
  if (safe.humanApproval !== undefined) {
    const approval = safe.humanApproval as Record<string, unknown>;
    if (typeof approval !== "object" || approval === null || !isSha256Digest(approval.requestHash) || typeof approval.approver !== "string" || !isSafeLabel(approval.approver, 80) || !isCanonicalUtcMs(approval.approvedAt)) {
      error("MAESTRO_APPROVAL_INVALID", "Aprobación humana mal formada.");
    }
  }
  return safe as unknown as MaestroInput;
}

/** Evaluates a single Manual Maestro improvement through the full control chain. */
export function evaluateMaestroControl(
  catalog: MaestroCatalog,
  rawInput: unknown,
  options: MaestroEvaluationOptions,
): MaestroSkillResult {
  if (!isCanonicalUtcMs(options.now)) {
    throw new MaestroCatalogError("MAESTRO_CLOCK_INVALID", "Reloj inyectado inválido.");
  }
  const state = options.state ?? createMaestroRuntimeState();
  let safeInput: MaestroInput;
  try {
    safeInput = validateInputShape(rawInput);
  } catch (error) {
    const code = error instanceof MaestroCatalogError ? error.code : "MAESTRO_INPUT_INVALID";
    const contract = compileMaestroContract(catalog, "IT-SK-001");
    // Reject without echoing untrusted content.
    return resultFailure(contract, null, state, options.now, "denied", code, "Entrada rechazada por el contrato.", [], {}, null, options);
  }
  const contract = compileMaestroContract(catalog, safeInput.itemId);
  const budget = options.budget ?? { maxCalls: 1, maxOperations: contract.maxOperations, maxCostUsd: 1 };
  const fail = (status: MaestroStatus, code: string, summary: string, warnings: string[] = [], metrics: Record<string, number> = {}, crown: MaestroSkillResult["crown"] = null) =>
    resultFailure(contract, safeInput, state, options.now, status, code, summary, warnings, metrics, crown, options);

  // T02/T03: secret boundary before any further processing or serialization.
  const leak = secretFinding(canonicalJson({ payload: safeInput.payload, resource: safeInput.resource }));
  if (leak) {
    return fail("denied", leak, "Resultado bloqueado: se detectó material sensible.");
  }
  if (state.lastEvaluatedAt !== null && safeInput.evaluatedAt < state.lastEvaluatedAt) {
    return fail("denied", "MAESTRO_CLOCK_REGRESSION", "Marca de evaluación no monótona.");
  }
  state.lastEvaluatedAt = safeInput.evaluatedAt;
  if (state.calls >= budget.maxCalls) {
    return fail("denied", "MAESTRO_CALL_BUDGET", "Presupuesto de llamadas agotado.");
  }
  if (options.signal?.aborted) {
    return fail("denied", "MAESTRO_CANCELLED", "Cancelación cooperativa confirmada.");
  }
  if (Date.parse(safeInput.expiresAt) <= Date.parse(safeInput.evaluatedAt) || Date.parse(safeInput.expiresAt) <= Date.parse(options.now)) {
    return fail("denied", "MAESTRO_VALIDITY_EXPIRED", "Vigencia de la autorización vencida.");
  }
  state.calls += 1;

  // CROWN 6-factor strict-wins (reuse canonical verdict digest).
  const factors: Record<CrownFactorName, { present: boolean; evidence_ref?: string }> = {
    identity: { present: options.trust?.signedActor === safeInput.actor, evidence_ref: `signed:${safeInput.actor}` },
    authority: {
      present: safeInput.capabilities.includes(contract.capability) && !(safeInput.revokedCapabilities ?? []).includes(contract.capability),
      evidence_ref: `capability:${contract.capability}`,
    },
    policy: { present: isSafeSemver(safeInput.policyVersion), evidence_ref: `policy:${safeInput.policyVersion}` },
    evidence: { present: isSha256Digest(safeInput.evidenceRef), evidence_ref: safeInput.evidenceRef },
    safety: { present: leak === null && options.signal?.aborted !== true, evidence_ref: "safety:canonical-secret-scan" },
    validity: { present: true, evidence_ref: `validity:${safeInput.expiresAt}` },
  };
  const crownVerdict = evaluateCrown({
    operation_id: safeInput.correlationId,
    operation_type: contract.controlId,
    decision_class: contract.risk === "high" ? "D2" : contract.risk === "medium" ? "D1" : "D0",
    factors,
    expires_at: safeInput.expiresAt,
    evaluated_at: options.now,
    requires_human_approval: contract.approvalRequired,
  });
  const crown = {
    version: CROWN_VERSION as typeof MAESTRO_CROWN_VERSION,
    verdict: crownVerdict.verdict,
    missingFactors: crownVerdict.missing_factors,
    verdictDigest: crownVerdict.verdict_digest,
  };
  if (crownVerdict.verdict === "REJECT") {
    return fail("denied", "MAESTRO_CROWN_REJECT", "Denegación por defecto: factores CROWN ausentes.", [`missing:${crownVerdict.missing_factors.join(",")}`], {}, crown);
  }
  let approvalVerified = false;
  if (crownVerdict.verdict === "ESCALATE") {
    const approval = safeInput.humanApproval;
    const expectedHash = maestroRequestHash(safeInput);
    if (
      !approval ||
      approval.requestHash !== expectedHash ||
      approval.approvedAt > options.now ||
      Date.parse(approval.approvedAt) < Date.parse(safeInput.evaluatedAt)
    ) {
      return fail("denied", "MAESTRO_HUMAN_APPROVAL_REQUIRED", "Se requiere aprobación humana vinculada al hash exacto de la solicitud.", [], {}, crown);
    }
    approvalVerified = true;
  }

  // Hyper Core Turbo deterministic plan: stable step order derived from contract.
  const planSteps = [
    "crown.factors",
    `enforce.${contract.enforcement}`,
    "bookpi.append",
    "result.digest",
  ].sort();
  const planDigest = sha256Digest(canonicalJson(planSteps));
  let outcome: ProfileOutcome;
  try {
    outcome = enforceProfile(contract, safeInput, state, options);
  } catch (error) {
    outcome = error instanceof MaestroCatalogError
      ? { ok: false, code: error.code, detail: "Entrada no apta para el plan determinista.", metrics: {} }
      : { ok: false, code: "MAESTRO_ENFORCEMENT_ERROR", detail: "Fallo aislado del enforcement.", metrics: {} };
  }
  const metrics = boundedMetrics({ ...outcome.metrics, planSteps: planSteps.length, crownFactors: 6, calls: state.calls });
  if (!outcome.ok) {
    return fail("denied", outcome.code, "Control denegado por el núcleo gobernado.", [], metrics, crown);
  }
  if (options.signal?.aborted) {
    return fail("denied", "MAESTRO_CANCELLED", "Cancelación confirmada antes de effects.", [], metrics, crown);
  }

  const data = {
    enforcement: contract.enforcement,
    layer: contract.layer,
    applied: !outcome.duplicate,
    planDigest,
    contractDigest: contract.contractDigest,
    approvedByHuman: approvalVerified,
  };
  const evidence: MaestroEvidence[] = [
    {
      id: sha256Digest(`evidence:${safeInput.correlationId}:${contract.itemId}`),
      provenance: "local-governed-runtime",
      locator: "config/maestro/controls.v1.json",
      verifier: "sha256+ed25519-crown",
      date: options.now,
    },
    {
      id: safeInput.evidenceRef,
      provenance: "caller-declared-evidence",
      locator: safeInput.resource,
      verifier: "sha256",
      date: safeInput.evaluatedAt,
    },
  ];
  const status: MaestroStatus = approvalVerified ? "escalated" : "evaluated";
  const resultHash = sha256Digest(canonicalJson({
    data,
    evidence,
    policy: safeInput.policyVersion,
    itemId: contract.itemId,
    decision: approvalVerified ? "ESCALATE" : "ALLOW",
    contractDigest: contract.contractDigest,
  }));
  const audit = state.bookPi.append({
    correlationId: safeInput.correlationId,
    itemId: contract.itemId,
    controlId: contract.controlId,
    decision: approvalVerified ? "ESCALATE" : "ALLOW",
    errorCode: null,
    type: `maestro.${contract.layer.toLowerCase()}.${outcome.duplicate ? "duplicate" : "evaluated"}`,
    timestamp: options.now,
    version: MAESTRO_RUNTIME_VERSION,
    resultHash,
    metrics,
  });
  const chain = state.bookPi.verify();
  if (!chain.ok || !state.bookPi.readAfterWrite(audit.eventId)) {
    return fail("denied", "MAESTRO_BOOKPI_TAMPERED", "Cadena de evidencia no verificable.", [], metrics, crown);
  }
  const warnings: string[] = [];
  if (outcome.duplicate) warnings.push("idempotent-duplicate-no-effect");
  if (approvalVerified) warnings.push("human-approval-scoped-to-request-hash");
  return {
    schema: MAESTRO_SKILL_RESULT_SCHEMA,
    skillId: contract.itemId,
    status,
    summary: approvalVerified
      ? "Control verificado con aprobación humana vinculada a la solicitud; sin autoridad de ejecución."
      : "Control verificado localmente con evidencia encadenada; sin autoridad de ejecución.",
    data,
    evidence,
    warnings,
    auditEvents: [audit],
    requiresHumanReview: approvalVerified,
    resultHash,
    errorCode: null,
    grantsAuthority: false,
    operationalVerification: "UNVERIFIED",
    localVerification: "AUTOMATED_TESTED",
    contractDigest: contract.contractDigest,
    crown,
    metrics,
  };
}

export type MaestroCaseMode = "positive" | "negative" | "failureInjection";

export interface MaestroCaseFixture {
  input: MaestroInput;
  trust: MaestroTrustContext;
  signal?: AbortSignal;
  circuitBreaker?: { state: "closed" | "open" };
  seedState?: (state: MaestroRuntimeState) => void;
}

/** Deterministic positive / negative / failure-injection fixtures per improvement. */
export function buildMaestroCase(
  catalog: MaestroCatalog,
  itemId: string,
  mode: MaestroCaseMode,
  options: { now: string; publicKeyPem?: string; privateKey?: KeyObject },
): MaestroCaseFixture {
  const contract = compileMaestroContract(catalog, itemId);
  const modeTag = mode === "positive" ? "ok" : mode === "negative" ? "neg" : "fault";
  const correlationId = `corr-${contract.controlId.toLowerCase()}-${contract.layer.toLowerCase()}-${modeTag}`;
  const evaluatedAt = "2026-12-23T12:00:00.000Z";
  const expiresAt = "2026-12-23T12:05:00.000Z";
  const actor = "operator-tamv";
  const base = {
    itemId,
    actor,
    action: `maestro.${contract.domainCode.toLowerCase()}.${contract.slug}`,
    correlationId,
    evaluatedAt,
    expiresAt,
    policyVersion: "1.0.0",
    resource: `maestro/${contract.domainCode.toLowerCase()}/${contract.slug}`,
    capabilities: [contract.capability],
    revokedCapabilities: [] as string[],
    evidenceRef: sha256Digest(`evidence:${contract.controlId}:${modeTag}`),
  };
  let payload: Record<string, unknown>;
  let trust: MaestroTrustContext = { signedActor: actor };
  let circuitBreaker: { state: "closed" | "open" } | undefined;
  let seedState: ((state: MaestroRuntimeState) => void) | undefined;
  const p = contract.enforcement;

  if (p === "capability") {
    payload = {
      scopes: [contract.capability],
      proposalHash: sha256Digest(`proposal:${contract.controlId}`),
      approvalHash: sha256Digest(`approval:${contract.controlId}`),
      riskContext: "bounded",
    };
    if (mode === "negative") payload.scopes = ["maestro:*:*"];
    if (mode === "failureInjection") base.revokedCapabilities = [contract.capability];
  } else if (p === "manifest") {
    const manifest = {
      schema: "tamv.skill-manifest/v1",
      id: `skill.maestro.${contract.slug}`,
      version: "1.0.0",
      owner: "OsoPanda1",
      risk: contract.risk,
      capabilities: [contract.capability],
      dependencies: ["tamv.maestro.controls/v1"],
      inputSchema: { type: "object", additionalProperties: false },
      outputSchema: { type: "object", additionalProperties: false },
      reviewPolicy: "human-approval-for-high-risk",
    };
    payload = { manifest };
    if (mode === "negative") payload.manifest = { ...manifest, version: "no-semver" };
    if (mode === "failureInjection") {
      payload = { manifest, toJSON: () => "hostil" };
    }
  } else if (p === "integrity") {
    const data = `contenido-verificable-${contract.controlId}-${modeTag}`;
    payload = { data, sha256: sha256Digest(data), verified: false };
    if (mode === "negative") payload.sha256 = sha256Digest(`otro-${contract.controlId}`);
    if (mode === "failureInjection") payload = { data, sha256: sha256Digest(`forged-${contract.controlId}`), verified: true };
  } else if (p === "signature") {
    const message = `tamv-maestro-attestation-${contract.controlId}-${modeTag}`;
    const generated = options.privateKey && options.publicKeyPem ? null : generateKeyPairSync("ed25519");
    const privateKey = options.privateKey ?? generated!.privateKey;
    const publicKeyPem = options.publicKeyPem ?? generated!.publicKey.export({ type: "spki", format: "pem" }).toString();
    const signatureBase64 = sign(null, Buffer.from(message, "utf8"), privateKey).toString("base64");
    trust = { signedActor: actor, publicKeyPem };
    payload = { message, signatureBase64 };
    if (mode === "negative") payload.message = `${message}-manipulado`;
    if (mode === "failureInjection") payload.signatureBase64 = "!!!firma-invalida!!!";
  } else if (p === "secret_boundary") {
    payload = { text: `texto publico verificable para ${contract.slug}` };
    if (mode === "negative") payload = { text: "credencial token=hf_abcdefghijklmnopqrstuvwxyz123456" };
    if (mode === "failureInjection") payload = { text: "Authorization: Bearer sk-abcdefghijklmnopqrstuvwxyz1234" };
  } else if (p === "budget") {
    payload = { requestedUnits: 3, limitUnits: Math.min(10, contract.maxOperations), estimatedCostUsd: 0.05, timeoutMs: 1000 };
    if (mode === "negative") payload = { ...payload, requestedUnits: 99 };
    if (mode === "failureInjection") payload = { requestedUnits: 3, limitUnits: 100000, estimatedCostUsd: 999, timeoutMs: 999999 };
  } else if (p === "isolation") {
    payload = { tenant: "tenant-a", boundary: "local", destination: `local:local/${contract.slug}` };
    if (mode === "negative") payload = { ...payload, destination: "https://externo.example/../../secreto" };
    if (mode === "failureInjection") payload = { ...payload, tenant: "../escape" };
  } else if (p === "determinism") {
    const plan = [
      { id: "step-2", op: "record" },
      { id: "step-1", op: "validate" },
    ];
    const sorted = [...plan].sort((a, b) => a.id.localeCompare(b.id));
    const idempotencyKey = `idem-${contract.slug}`;
    payload = { idempotencyKey, sequence: 1, plan, planHash: sha256Digest(canonicalJson(sorted)) };
    if (mode === "negative") payload = { ...payload, planHash: sha256Digest("plan-manipulado") };
    if (mode === "failureInjection") {
      seedState = (state) => { state.sequenceByKey.set(idempotencyKey, 1); };
    }
  } else if (p === "resilience") {
    payload = { rollbackPlan: "restore-last-approved", retryBudget: 1, deadlineMs: 1000, circuitState: "closed" };
    if (mode === "negative") payload = { ...payload, circuitState: "open" };
    if (mode === "failureInjection") circuitBreaker = { state: "open" };
  } else {
    const sources = [
      { path: "config/maestro/controls.v1.json", sha256: sha256Digest(`source-${contract.controlId}`) },
      { path: `docs/architecture/${contract.slug}.md`, sha256: sha256Digest(`source-b-${contract.controlId}`) },
    ];
    payload = { correlationId, locator: "config/maestro/controls.v1.json", verifier: "sha256", sources, sourcesDigest: sha256Digest(canonicalJson(sources)) };
    if (mode === "negative") payload.sourcesDigest = sha256Digest("fuentes-manipuladas");
    if (mode === "failureInjection") {
      seedState = (state) => {
        state.bookPi.append({
          correlationId: `corr-seed-${contract.controlId}`,
          itemId: "IT-SK-001",
          controlId: "MC-001",
          decision: "DENY",
          errorCode: "MAESTRO_SEED",
          type: "maestro.seed",
          timestamp: "2026-12-23T11:59:00.000Z",
          version: MAESTRO_RUNTIME_VERSION,
          resultHash: sha256Digest("seed"),
          metrics: { seed: 1 },
        });
        state.bookPi.injectTamperForTest();
      };
    }
  }

  const input: MaestroInput = { ...base, payload };
  if (contract.approvalRequired) {
    const { humanApproval: _omit, ...hashInput } = input;
    input.humanApproval = {
      requestHash: maestroRequestHash(hashInput),
      approver: "reviewer-tamv",
      approvedAt: "2026-12-23T12:00:00.000Z",
    };
  }
  return { input, trust, circuitBreaker, seedState };
}

export interface MaestroVerificationEntry {
  itemId: string;
  controlId: string;
  layer: "P0" | "P1" | "P2";
  enforcement: MaestroEnforcement;
  positive: string;
  negative: string;
  failureInjection: string;
  evidence: string;
}

export interface MaestroVerificationReport {
  schema: "tamv.maestro.verification/v1";
  version: typeof MAESTRO_RUNTIME_VERSION;
  catalogSchema: typeof MAESTRO_SCHEMA;
  catalogVersion: string;
  executedAt: string;
  catalogDigest: string;
  counts: {
    improvements: number;
    controls: number;
    domains: number;
    positivePassed: number;
    negativeRejected: number;
    failureInjectionRejected: number;
    evidenceVerified: number;
    failures: number;
    secretLeaks: number;
  };
  byEnforcement: Record<string, number>;
  domains: Array<{
    code: string;
    name: string;
    federation: string;
    controls: number;
    improvements: number;
    positivePassed: number;
    negativeRejected: number;
    failureInjectionRejected: number;
    evidenceVerified: number;
  }>;
  failuresList: string[];
  digest: string;
}

const FINGERPRINT = /"(?:hf_|gh[pousr]_|sk-|AKIA)[A-Za-z0-9._~+/-]{12,}|-----BEGIN .*PRIVATE KEY-----|\bBearer\s+[A-Za-z0-9._~-]{20,}/iu;

/**
 * Executes real positive, negative, failure-injection and evidence checks for
 * all 540 improvements. Deterministic for a fixed catalog and `now`.
 */
export function runMaestroVerification(
  catalog: MaestroCatalog,
  options: { now: string; publicKeyPem?: string; privateKey?: KeyObject },
): MaestroVerificationReport {
  const generated = options.privateKey && options.publicKeyPem ? null : generateKeyPairSync("ed25519");
  const publicKeyPem = options.publicKeyPem ?? generated!.publicKey.export({ type: "spki", format: "pem" }).toString();
  const privateKey = options.privateKey ?? generated!.privateKey;
  const trustedOptions = { now: options.now, publicKeyPem, privateKey };

  const failuresList: string[] = [];
  let positivePassed = 0;
  let negativeRejected = 0;
  let failureInjectionRejected = 0;
  let evidenceVerified = 0;
  let secretLeaks = 0;
  const byEnforcement: Record<string, number> = {};
  const domainStats = new Map(catalog.domains.map((domain) => [domain.code, {
    code: domain.code,
    name: domain.name,
    federation: domain.federation,
    controls: 10,
    improvements: 0,
    positivePassed: 0,
    negativeRejected: 0,
    failureInjectionRejected: 0,
    evidenceVerified: 0,
  }]));

  for (const control of catalog.controls) {
    byEnforcement[control.enforcement] = (byEnforcement[control.enforcement] ?? 0) + 1;
    for (const item of control.items) {
      const domainStat = domainStats.get(control.domainCode);
      if (domainStat) domainStat.improvements += 1;
      const tag = `${item.id}:${item.layer}:${control.enforcement}`;
      const positive = buildMaestroCase(catalog, item.id, "positive", trustedOptions);
      const positiveState = createMaestroRuntimeState();
      positive.seedState?.(positiveState);
      const positiveResult = evaluateMaestroControl(catalog, positive.input, {
        now: options.now,
        state: positiveState,
        trust: positive.trust,
        circuitBreaker: positive.circuitBreaker,
      });
      const positiveOk = (positiveResult.status === "evaluated" || positiveResult.status === "escalated") &&
        positiveResult.skillId === item.id &&
        /^sha256:[a-f0-9]{64}$/u.test(positiveResult.resultHash) &&
        positiveResult.grantsAuthority === false &&
        positiveResult.operationalVerification === "UNVERIFIED" &&
        positiveResult.crown?.version === MAESTRO_CROWN_VERSION;
      if (positiveOk) {
        positivePassed += 1;
        if (domainStat) domainStat.positivePassed += 1;
      } else failuresList.push(`${tag}:positive:${positiveResult.errorCode ?? positiveResult.status}`);

      const negative = buildMaestroCase(catalog, item.id, "negative", trustedOptions);
      const negativeState = createMaestroRuntimeState();
      negative.seedState?.(negativeState);
      const negativeResult = evaluateMaestroControl(catalog, negative.input, {
        now: options.now,
        state: negativeState,
        trust: negative.trust,
        circuitBreaker: negative.circuitBreaker,
      });
      if (negativeResult.status === "denied" && typeof negativeResult.errorCode === "string") {
        negativeRejected += 1;
        if (domainStat) domainStat.negativeRejected += 1;
      } else failuresList.push(`${tag}:negative:${negativeResult.status}`);

      const injection = buildMaestroCase(catalog, item.id, "failureInjection", trustedOptions);
      const injectionState = createMaestroRuntimeState();
      injection.seedState?.(injectionState);
      const injectionResult = evaluateMaestroControl(catalog, injection.input, {
        now: options.now,
        state: injectionState,
        trust: injection.trust,
        circuitBreaker: injection.circuitBreaker,
      });
      const injectionOk = injectionResult.status === "denied" && typeof injectionResult.errorCode === "string";
      if (injectionOk) {
        failureInjectionRejected += 1;
        if (domainStat) domainStat.failureInjectionRejected += 1;
      } else failuresList.push(`${tag}:failureInjection:${injectionResult.status}`);

      const serialized = canonicalJson([positiveResult, negativeResult, injectionResult, positiveState.bookPi.exportRedacted()]);
      if (FINGERPRINT.test(serialized)) {
        secretLeaks += 1;
        failuresList.push(`${tag}:secret-leak`);
      }
      const chain = positiveState.bookPi.verify();
      const evidenceOk = chain.ok &&
        chain.count > 0 &&
        positiveResult.auditEvents.length === 1 &&
        positiveState.bookPi.readAfterWrite(positiveResult.auditEvents[0].eventId) &&
        positiveResult.auditEvents[0].correlationId === positive.input.correlationId &&
        positiveResult.auditEvents[0].version === MAESTRO_RUNTIME_VERSION &&
        Object.keys(positiveResult.auditEvents[0].metrics).length > 0 &&
        /^sha256:[a-f0-9]{64}$/u.test(positiveResult.auditEvents[0].resultHash);
      if (evidenceOk) {
        evidenceVerified += 1;
        if (domainStat) domainStat.evidenceVerified += 1;
      } else failuresList.push(`${tag}:evidence:${chain.reason ?? "chain"}`);
    }
  }

  const counts = {
    improvements: catalog.counts.improvements,
    controls: catalog.counts.controls,
    domains: catalog.counts.domains,
    positivePassed,
    negativeRejected,
    failureInjectionRejected,
    evidenceVerified,
    failures: failuresList.length,
    secretLeaks,
  };
  const orderedByEnforcement: Record<string, number> = {};
  for (const key of Object.keys(byEnforcement).sort()) orderedByEnforcement[key] = byEnforcement[key];
  const body = {
    schema: "tamv.maestro.verification/v1" as const,
    version: MAESTRO_RUNTIME_VERSION,
    catalogSchema: MAESTRO_SCHEMA,
    catalogVersion: catalog.version,
    catalogDigest: sha256Digest(canonicalJson(catalog)),
    executedAt: options.now,
    counts,
    byEnforcement: orderedByEnforcement,
    domains: [...domainStats.values()],
    failuresList: failuresList.slice(0, 50),
  };
  return { ...body, digest: sha256Digest(canonicalJson(body)) };
}

export const MAESTRO_THREAT_CONTROLS = [
  { id: "T01", threat: "Permiso ausente", control: "CROWN authority factor + MAESTRO_CAPABILITY_DENIED" },
  { id: "T02", threat: "Salida con secreto", control: "secretFinding sobre entrada, resultado y BookPI; bloqueo sin eco" },
  { id: "T03", threat: "JSON con toJSON hostil", control: "safeCanonicalize (data descriptors only) + MAESTRO_HOSTILE_JSON" },
  { id: "T04", threat: "Timeout sin cancelación", control: "AbortSignal + MAESTRO_CANCELLED + deadline acotado" },
  { id: "T05", threat: "verified=true falsificado", control: "MAESTRO_FORGED_VERIFIED al comparar huella real" },
  { id: "T06", threat: "URI no localizable", control: "MAESTRO_BOUNDARY_VIOLATION + locator acotado" },
  { id: "T07", threat: "Evento de auditoría mutable", control: "cadena SHA-256 BookPI + readAfterWrite + MAESTRO_BOOKPI_TAMPERED" },
  { id: "T08", threat: "Skill mutada tras registro", control: "contractDigest y resultHash vinculados al catálogo versionado" },
  { id: "T09", threat: "Estado success falso", control: "unión cerrada de status + hash de resultado + CROWN" },
  { id: "T10", threat: "Confusión de federaciones", control: "capacidad maestro:<domain>:<slug> + dominio por control" },
  { id: "T11", threat: "Nanolize veredicto desatado", control: "manifest + digest de baseline/candidato, sin equivalencia automática" },
  { id: "T12", threat: "Simulación tratada como hecho", control: "operationalVerification UNVERIFIED y localVerification AUTOMATED_TESTED" },
  { id: "T13", threat: "Memoria no persistida", control: "BookPI read-after-write explícito; sin afirmación de durabilidad externa" },
  { id: "T14", threat: "Citas desplazadas en slides", control: "evidence con id, procedencia, locator, verificador y fecha" },
  { id: "T15", threat: "Dependencia de terceros", control: "inventario de dependencias en manifiesto y revisión de licencias declarada" },
] as const;

export { getMaestroItem, compileMaestroContract, MaestroCatalogError };
