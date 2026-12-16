import { assertTransition, type OperationState } from "./ambiguous-write.ts";

export const OPERATION_READ_SCHEMA = "tamv-operation-read/v1" as const;
const SHA256 = /^[a-f0-9]{64}$/u;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/u;
const STATES = new Set<OperationState>(["PENDING", "IN_PROGRESS", "RECONCILING", "COMMITTED", "REJECTED", "MANUAL_REVIEW"]);
const EVENT_TYPES = new Set(["CREATED", "STARTED", "COMMITTED", "REJECTED", "RECONCILIATION_REQUIRED", "MANUAL_REVIEW"]);

export interface OperationQueryClient {
  query(text: string, values?: unknown[]): Promise<{ rows: Array<Record<string, unknown>> }>;
}

export interface OperationEventReadRecord {
  version: number;
  eventType: string;
  fromState: OperationState | null;
  toState: OperationState;
  requestDigest: string;
  resultDigest: string | null;
  previousEventHash: string | null;
  eventHash: string;
  observedAt: string;
}

export interface OperationReadRecord {
  schemaVersion: typeof OPERATION_READ_SCHEMA;
  operationId: string;
  tenantId: string;
  operationName: string;
  state: OperationState;
  version: number;
  requestDigest: string;
  resultDigest: string | null;
  committedAt: string | null;
  createdAt: string;
  updatedAt: string;
  events: OperationEventReadRecord[];
}

export interface OperationIdempotencyScope {
  tenantId: string;
  operationName: string;
  idempotencyKey: string;
}

const OPERATION_COLUMNS = `
  operation_id, tenant_id, operation_name, state, version,
  request_digest, result_digest, created_at, updated_at, committed_at
`;

const EVENT_COLUMNS = `
  operation_version, event_type, from_state, to_state,
  request_digest, result_digest, previous_event_hash, event_hash, observed_at
`;

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== "string" || value.length === 0) throw new TypeError(`invalid ${key}`);
  return value;
}

function timestamp(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) throw new TypeError(`invalid ${key}`);
  return date.toISOString();
}

function optionalTimestamp(row: Record<string, unknown>, key: string): string | null {
  if (row[key] === null || row[key] === undefined) return null;
  return timestamp(row, key);
}

function state(value: unknown): OperationState {
  if (typeof value !== "string" || !STATES.has(value as OperationState)) throw new TypeError("invalid state");
  return value as OperationState;
}

function safeId(value: unknown, key: string): string {
  if (typeof value !== "string" || !SAFE_ID.test(value)) throw new TypeError(`invalid ${key}`);
  return value;
}

function digest(value: unknown, key: string, nullable = false): string | null {
  if (value === null || value === undefined) {
    if (nullable) return null;
    throw new TypeError(`invalid ${key}`);
  }
  if (typeof value !== "string" || !SHA256.test(value)) throw new TypeError(`invalid ${key}`);
  return value;
}

function mapEvent(row: Record<string, unknown>): OperationEventReadRecord {
  const version = Number(row.operation_version);
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("invalid operation_version");
  const eventType = text(row, "event_type");
  if (!EVENT_TYPES.has(eventType)) throw new TypeError("invalid event_type");
  const toState = state(row.to_state);
  const fromState = row.from_state === null || row.from_state === undefined ? null : state(row.from_state);
  const requestDigest = digest(row.request_digest, "event request_digest") as string;
  const resultDigest = digest(row.result_digest, "event result_digest", true);
  const previousEventHash = digest(row.previous_event_hash, "previous_event_hash", true);
  if ((version === 1) !== (fromState === null)) throw new TypeError("event predecessor mismatch");
  if ((toState === "COMMITTED") !== (resultDigest !== null)) throw new TypeError("event result digest does not match state");
  if (version === 1) {
    if (eventType !== "CREATED" || toState !== "PENDING" || previousEventHash !== null) {
      throw new TypeError("invalid genesis event");
    }
  } else {
    if (fromState === null || previousEventHash === null) throw new TypeError("event chain predecessor is missing");
    assertTransition(fromState, toState);
    const expectedType = toState === "IN_PROGRESS" ? "STARTED"
      : toState === "COMMITTED" ? "COMMITTED"
      : toState === "REJECTED" ? "REJECTED"
      : toState === "RECONCILING" ? "RECONCILIATION_REQUIRED"
      : "MANUAL_REVIEW";
    if (eventType !== expectedType) throw new TypeError("event type does not match state transition");
  }
  return {
    version,
    eventType,
    fromState,
    toState,
    requestDigest,
    resultDigest,
    previousEventHash,
    eventHash: digest(row.event_hash, "event_hash") as string,
    observedAt: timestamp(row, "observed_at"),
  };
}

export function mapOperationRecord(row: Record<string, unknown>, events: Array<Record<string, unknown>>): OperationReadRecord {
  const operationId = safeId(row.operation_id, "operation_id");
  const tenantId = safeId(row.tenant_id, "tenant_id");
  const operationName = safeId(row.operation_name, "operation_name");
  const operationState = state(row.state);
  const version = Number(row.version);
  if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("invalid version");
  const requestDigest = digest(row.request_digest, "request_digest") as string;
  const resultDigest = digest(row.result_digest, "result_digest", true);
  const committedAt = optionalTimestamp(row, "committed_at");
  if ((operationState === "COMMITTED") !== (resultDigest !== null)) throw new TypeError("result digest does not match state");
  if ((operationState === "COMMITTED") !== (committedAt !== null)) throw new TypeError("commit timestamp does not match state");

  const mappedEvents = events.map(mapEvent);
  if (mappedEvents.length !== version) throw new TypeError("operation event count does not match version");
  for (let index = 0; index < mappedEvents.length; index += 1) {
    const event = mappedEvents[index];
    if (event.version !== index + 1) throw new TypeError("operation event sequence has a gap or duplicate");
    if (event.requestDigest !== requestDigest) throw new TypeError("event request digest does not match operation");
    if (index > 0) {
      const previous = mappedEvents[index - 1];
      if (Date.parse(event.observedAt) < Date.parse(previous.observedAt)) {
        throw new TypeError("operation event timestamps are not chronological");
      }
      if (event.previousEventHash !== previous.eventHash || event.fromState !== previous.toState) {
        throw new TypeError("operation event hash chain or state predecessor is broken");
      }
    }
  }
  const latest = mappedEvents[mappedEvents.length - 1];
  if (latest.version !== version || latest.toState !== operationState || latest.resultDigest !== resultDigest) {
    throw new TypeError("latest event does not match operation");
  }

  return {
    schemaVersion: OPERATION_READ_SCHEMA,
    operationId,
    tenantId,
    operationName,
    state: operationState,
    version,
    requestDigest,
    resultDigest,
    committedAt,
    createdAt: timestamp(row, "created_at"),
    updatedAt: timestamp(row, "updated_at"),
    events: mappedEvents,
  };
}

async function readEvents(client: OperationQueryClient, operationId: string): Promise<Array<Record<string, unknown>>> {
  const result = await client.query(
    `SELECT ${EVENT_COLUMNS} FROM public.governance_operation_events WHERE operation_id = $1 ORDER BY operation_version ASC`,
    [operationId],
  );
  return result.rows;
}

export async function readOperationById(client: OperationQueryClient, operationId: string): Promise<OperationReadRecord | null> {
  if (!SAFE_ID.test(operationId)) throw new TypeError("invalid operation_id");
  const result = await client.query(
    `SELECT ${OPERATION_COLUMNS} FROM public.governance_operations WHERE operation_id = $1 LIMIT 1`,
    [operationId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return mapOperationRecord(row, await readEvents(client, operationId));
}

export async function readOperationByIdempotencyKey(
  client: OperationQueryClient,
  scope: OperationIdempotencyScope,
): Promise<OperationReadRecord | null> {
  for (const [key, value] of Object.entries(scope)) {
    if (typeof value !== "string") throw new TypeError(`invalid ${key}`);
    if (key === "idempotencyKey" ? !IDEMPOTENCY_KEY.test(value) : !SAFE_ID.test(value)) {
      throw new TypeError(`invalid ${key}`);
    }
  }
  const result = await client.query(
    `SELECT ${OPERATION_COLUMNS} FROM public.governance_operations
     WHERE tenant_id = $1 AND operation_name = $2 AND idempotency_key = $3 LIMIT 1`,
    [scope.tenantId, scope.operationName, scope.idempotencyKey],
  );
  const row = result.rows[0];
  if (!row) return null;
  return mapOperationRecord(row, await readEvents(client, safeId(row.operation_id, "operation_id")));
}
