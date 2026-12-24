/**
 * Contrato versionado de eventos entre federaciones (FED-INTEROP-001).
 *
 * Módulo puro (sin alias `@/` ni acceso a red/base de datos) para que lo usen
 * las rutas, los scripts de CI y las pruebas. Un evento válido acredita su
 * forma y su digest canónico local; NO acredita entrega, consenso, despliegue
 * ni una integración productiva entre federaciones.
 */
import { timingSafeEqual } from "node:crypto";
import { canonicalJson, isDigest, sha256Hex } from "../msr/v2/canonical.ts";
import {
  CANONICAL_FEDERATION_CODES,
  resolveLegacyFederation,
  type CanonicalFederationCode,
  type TaxonomyAdapterCatalog,
} from "./canonical-registry.ts";

export const FEDERATION_EVENT_SCHEMA = "tamv-federation-event/v1" as const;
export const FEDERATION_EVENT_SCHEMA_VERSION = 1 as const;
export const FEDERATION_EVENT_TYPES = [
  "domain.evaluate",
  "knowledge.lookup",
  "policy.decision",
  "outbox.receipt",
  "runtime.health",
] as const;
export type FederationEventType = (typeof FEDERATION_EVENT_TYPES)[number];
export const FEDERATION_EVENT_MAX_PAYLOAD_BYTES = 16_384;
export const FEDERATION_EVENT_MAX_SKEW_MS = 300_000;

const KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/u;
const SUBJECT_PATTERN = /^[A-Za-z0-9._:\/-]{1,128}$/u;
const VERSION_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/u;
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/u;

export interface FederationEventProvenance {
  sourcePath: string;
  sourceSha256: string;
  policyVersion: string;
}

export interface FederationEvent {
  schema: typeof FEDERATION_EVENT_SCHEMA;
  schemaVersion: typeof FEDERATION_EVENT_SCHEMA_VERSION;
  eventId: string;
  issuer: CanonicalFederationCode;
  type: FederationEventType;
  subject: string;
  idempotencyKey: string;
  sequence: number;
  timestamp: string;
  provenance: FederationEventProvenance;
  payload: Record<string, unknown>;
  payloadSha256: string;
}

export interface FederationEventInput {
  issuer: CanonicalFederationCode;
  type: FederationEventType;
  subject: string;
  idempotencyKey: string;
  sequence: number;
  timestamp: string;
  provenance: FederationEventProvenance;
  payload: Record<string, unknown>;
}

export class FederationEventError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 422) {
    super(message);
    this.name = "FederationEventError";
    this.code = code;
    this.status = status;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function equalDigest(expected: string, actual: string): boolean {
  const left = Buffer.from(expected, "utf8");
  const right = Buffer.from(actual, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

function assertBoundedText(value: unknown, label: string, pattern: RegExp): string {
  if (typeof value !== "string" || !pattern.test(value)) {
    throw new FederationEventError("EVENT_FIELD_INVALID", `${label} no cumple el contrato del evento.`);
  }
  return value;
}

function parseTimestamp(value: unknown): string {
  const timestamp = assertBoundedText(value, "timestamp", ISO_TIMESTAMP_PATTERN);
  if (!Number.isFinite(Date.parse(timestamp))) {
    throw new FederationEventError("EVENT_TIMESTAMP_INVALID", "El sello de tiempo del evento no es válido.");
  }
  return timestamp;
}

function parseProvenance(value: unknown): FederationEventProvenance {
  if (!isPlainObject(value)) {
    throw new FederationEventError("EVENT_PROVENANCE_INVALID", "La procedencia del evento es obligatoria.");
  }
  if (typeof value.sourcePath !== "string" || value.sourcePath.length < 1 || value.sourcePath.length > 256) {
    throw new FederationEventError("EVENT_PROVENANCE_INVALID", "sourcePath no es válido.");
  }
  if (!isDigest(value.sourceSha256)) {
    throw new FederationEventError("EVENT_PROVENANCE_INVALID", "sourceSha256 debe ser un digest sha256:<hex>.");
  }
  return {
    sourcePath: value.sourcePath,
    sourceSha256: value.sourceSha256,
    policyVersion: assertBoundedText(value.policyVersion, "policyVersion", VERSION_PATTERN),
  };
}

function parsePayload(value: unknown): Record<string, unknown> {
  if (!isPlainObject(value)) {
    throw new FederationEventError("EVENT_PAYLOAD_INVALID", "El payload debe ser un objeto JSON.");
  }
  let canonical: string;
  try {
    canonical = canonicalJson(value);
  } catch {
    throw new FederationEventError("EVENT_PAYLOAD_INVALID", "El payload no es canonalizable.");
  }
  if (Buffer.byteLength(canonical, "utf8") > FEDERATION_EVENT_MAX_PAYLOAD_BYTES) {
    throw new FederationEventError("EVENT_PAYLOAD_TOO_LARGE", "El payload excede el límite del contrato.");
  }
  return value;
}

function assertIssuer(value: unknown): CanonicalFederationCode {
  if (typeof value !== "string" || !(CANONICAL_FEDERATION_CODES as readonly string[]).includes(value)) {
    throw new FederationEventError("EVENT_UNKNOWN_MAPPING", "El emisor no pertenece al perfil operativo v2.");
  }
  return value as CanonicalFederationCode;
}

function assertType(value: unknown): FederationEventType {
  if (typeof value !== "string" || !(FEDERATION_EVENT_TYPES as readonly string[]).includes(value)) {
    throw new FederationEventError("EVENT_UNKNOWN_MAPPING", "El tipo de evento no está registrado en el contrato v1.");
  }
  return value as FederationEventType;
}

function eventDigest(core: Omit<FederationEvent, "eventId">): string {
  return sha256Hex(canonicalJson({
    schema: core.schema,
    schemaVersion: core.schemaVersion,
    issuer: core.issuer,
    type: core.type,
    subject: core.subject,
    idempotencyKey: core.idempotencyKey,
    sequence: core.sequence,
    timestamp: core.timestamp,
    provenance: core.provenance,
    payloadSha256: core.payloadSha256,
  }));
}

export function createFederationEvent(input: FederationEventInput): FederationEvent {
  if (!isPlainObject(input)) {
    throw new FederationEventError("EVENT_SCHEMA_INVALID", "Se requiere un objeto de evento.");
  }
  const issuer = assertIssuer(input.issuer);
  const type = assertType(input.type);
  const subject = assertBoundedText(input.subject, "subject", SUBJECT_PATTERN);
  const idempotencyKey = assertBoundedText(input.idempotencyKey, "idempotencyKey", KEY_PATTERN);
  if (!Number.isSafeInteger(input.sequence) || input.sequence < 1 || input.sequence > 1_000_000_000) {
    throw new FederationEventError("EVENT_SEQUENCE_INVALID", "sequence debe ser un entero positivo acotado.");
  }
  const timestamp = parseTimestamp(input.timestamp);
  const provenance = parseProvenance(input.provenance);
  const payload = parsePayload(input.payload);
  const core: Omit<FederationEvent, "eventId"> = {
    schema: FEDERATION_EVENT_SCHEMA,
    schemaVersion: FEDERATION_EVENT_SCHEMA_VERSION,
    issuer,
    type,
    subject,
    idempotencyKey,
    sequence: input.sequence,
    timestamp,
    provenance,
    payload,
    payloadSha256: `sha256:${sha256Hex(canonicalJson(payload))}`,
  };
  return Object.freeze({ ...core, eventId: `sha256:${eventDigest(core)}` });
}

const EVENT_KEYS = [
  "schema", "schemaVersion", "eventId", "issuer", "type", "subject",
  "idempotencyKey", "sequence", "timestamp", "provenance", "payload", "payloadSha256",
] as const;

export interface VerifyEventOptions {
  now?: number;
  maxSkewMs?: number;
}

export function verifyFederationEvent(value: unknown, options: VerifyEventOptions = {}): FederationEvent {
  if (!isPlainObject(value)) {
    throw new FederationEventError("EVENT_SCHEMA_INVALID", "El evento debe ser un objeto JSON.");
  }
  const keys = Object.keys(value).sort();
  const expectedKeys = [...EVENT_KEYS].sort();
  if (keys.length !== expectedKeys.length || keys.some((key, index) => key !== expectedKeys[index])) {
    throw new FederationEventError("EVENT_SCHEMA_INVALID", "El evento contiene campos ausentes o desconocidos.");
  }
  if (value.schema !== FEDERATION_EVENT_SCHEMA || value.schemaVersion !== FEDERATION_EVENT_SCHEMA_VERSION) {
    throw new FederationEventError("EVENT_UNSUPPORTED_SCHEMA", "Sólo se acepta tamv-federation-event/v1.");
  }
  const issuer = assertIssuer(value.issuer);
  const type = assertType(value.type);
  const subject = assertBoundedText(value.subject, "subject", SUBJECT_PATTERN);
  const idempotencyKey = assertBoundedText(value.idempotencyKey, "idempotencyKey", KEY_PATTERN);
  if (!Number.isSafeInteger(value.sequence) || (value.sequence as number) < 1 || (value.sequence as number) > 1_000_000_000) {
    throw new FederationEventError("EVENT_SEQUENCE_INVALID", "sequence no es válido.");
  }
  const sequence = value.sequence as number;
  const timestamp = parseTimestamp(value.timestamp);
  const now = options.now ?? Date.now();
  const skew = Math.abs(now - Date.parse(timestamp));
  if (skew > (options.maxSkewMs ?? FEDERATION_EVENT_MAX_SKEW_MS)) {
    throw new FederationEventError("EVENT_TIMESTAMP_OUT_OF_WINDOW", "El evento está fuera de la ventana temporal permitida.");
  }
  const provenance = parseProvenance(value.provenance);
  const payload = parsePayload(value.payload);
  const expectedPayloadDigest = `sha256:${sha256Hex(canonicalJson(payload))}`;
  if (!equalDigest(expectedPayloadDigest, String(value.payloadSha256 ?? ""))) {
    throw new FederationEventError("EVENT_INTEGRITY_INVALID", "El digest del payload no coincide con el contenido.");
  }
  const core: Omit<FederationEvent, "eventId"> = {
    schema: FEDERATION_EVENT_SCHEMA,
    schemaVersion: FEDERATION_EVENT_SCHEMA_VERSION,
    issuer,
    type,
    subject,
    idempotencyKey,
    sequence,
    timestamp,
    provenance,
    payload,
    payloadSha256: expectedPayloadDigest,
  };
  const expectedId = `sha256:${eventDigest(core)}`;
  if (!equalDigest(expectedId, String(value.eventId ?? ""))) {
    throw new FederationEventError("EVENT_INTEGRITY_INVALID", "El identificador del evento no coincide con su contenido canónico.");
  }
  return Object.freeze({ ...core, eventId: expectedId });
}

export interface EventReplayReport {
  applied: FederationEvent[];
  duplicates: Array<{ idempotencyKey: string; eventId: string }>;
  rejected: Array<{ index: number; code: string; detail: string }>;
  lastSequenceByIssuer: Record<string, number>;
}

/**
 * Replay determinista: verifica cada evento, descarta duplicados por
 * idempotencyKey (conflicto = rechazo) y exige secuencia estrictamente creciente
 * por emisor. Un evento corrupto nunca bloquea ni aplica el resto del lote.
 */
export function replayFederationEvents(
  values: readonly unknown[],
  options: VerifyEventOptions = {},
): EventReplayReport {
  if (!Array.isArray(values) || values.length > 20) {
    throw new FederationEventError("EVENT_BATCH_INVALID", "Se requiere un lote de 1 a 20 eventos.");
  }
  const report: EventReplayReport = {
    applied: [],
    duplicates: [],
    rejected: [],
    lastSequenceByIssuer: {},
  };
  const seenKeys = new Map<string, string>();
  for (let index = 0; index < values.length; index += 1) {
    try {
      const event = verifyFederationEvent(values[index], options);
      const priorId = seenKeys.get(event.idempotencyKey);
      if (priorId !== undefined) {
        if (priorId !== event.eventId) {
          report.rejected.push({ index, code: "EVENT_IDEMPOTENCY_CONFLICT", detail: "La clave de idempotencia ya fue usada con otro contenido." });
        } else {
          report.duplicates.push({ idempotencyKey: event.idempotencyKey, eventId: event.eventId });
        }
        continue;
      }
      const lastSequence = report.lastSequenceByIssuer[event.issuer] ?? 0;
      if (event.sequence <= lastSequence) {
        report.rejected.push({ index, code: "EVENT_SEQUENCE_OUT_OF_ORDER", detail: "La secuencia del emisor no es estrictamente creciente." });
        continue;
      }
      seenKeys.set(event.idempotencyKey, event.eventId);
      report.lastSequenceByIssuer[event.issuer] = event.sequence;
      report.applied.push(event);
    } catch (error) {
      if (error instanceof FederationEventError) {
        report.rejected.push({ index, code: error.code, detail: error.message });
      } else {
        report.rejected.push({ index, code: "EVENT_VERIFICATION_FAILED", detail: "No se pudo verificar el evento." });
      }
    }
  }
  return report;
}

/**
 * Adapta un evento de taxonomía divergente al perfil v2. Por defecto rechaza
 * cualquier elemento sin decisión MAPPED registrada (fail-closed).
 */
export function adaptLegacyFederationEvent(
  catalog: TaxonomyAdapterCatalog,
  input: { taxonomyId: string; legacyId: string; event: FederationEventInput },
): FederationEvent {
  const resolution = resolveLegacyFederation(catalog, input.taxonomyId, input.legacyId);
  if (resolution.status !== "MAPPED" || resolution.canonicalCode === null) {
    throw new FederationEventError(
      "EVENT_UNKNOWN_MAPPING",
      `Sin decisión MAPPED para ${input.taxonomyId}:${input.legacyId} (${resolution.status}).`,
    );
  }
  return createFederationEvent({ ...input.event, issuer: resolution.canonicalCode });
}
