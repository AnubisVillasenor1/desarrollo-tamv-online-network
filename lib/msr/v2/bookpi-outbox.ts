import type { Pool } from "pg";

import { canonicalJson, sha256Hex } from "./canonical.ts";

export type BookPiOutboxEventType = "MSR_F_CERTIFIED" | "MSR_F_HWM_ADVANCED";
export type BookPiOutboxFailureStatus = "pending" | "dead_letter";

export interface BookPiOutboxEvent {
  eventId: string;
  eventType: BookPiOutboxEventType;
  federation: number;
  epoch: number;
  aggregateSha256: string;
  payload: Record<string, unknown>;
  payloadSha256: string;
  attempts: number;
  leaseOwner: string;
  leaseExpiresAt: string;
  createdAt: string;
}

export class BookPiOutboxError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 503) {
    super(message);
    this.name = "BookPiOutboxError";
    this.code = code;
    this.status = status;
  }
}

const SHA256 = /^[a-f0-9]{64}$/u;
const EVENT_TYPES = new Set<BookPiOutboxEventType>(["MSR_F_CERTIFIED", "MSR_F_HWM_ADVANCED"]);

function requireText(value: unknown, field: string, max = 256): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > max) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_ROW_INVALID", `Invalid outbox field: ${field}`);
  }
  return value;
}

function asIsoTimestamp(value: unknown, field: string): string {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_ROW_INVALID", `Invalid outbox timestamp: ${field}`);
  }
  return date.toISOString();
}

function asPayload(value: unknown): Record<string, unknown> {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      throw new BookPiOutboxError("BOOKPI_OUTBOX_PAYLOAD_INVALID", "Outbox payload is not valid JSON.");
    }
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_PAYLOAD_INVALID", "Outbox payload must be a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

function mapLeasedEvent(row: Record<string, unknown>, leaseOwner: string): BookPiOutboxEvent {
  const eventId = requireText(row.event_id, "event_id");
  const eventType = requireText(row.event_type, "event_type") as BookPiOutboxEventType;
  const federation = Number(row.federation_id);
  const epoch = Number(row.epoch);
  const aggregateSha256 = requireText(row.aggregate_sha256, "aggregate_sha256");
  const payloadSha256 = requireText(row.payload_sha256, "payload_sha256");
  const attempts = Number(row.attempts);
  if (!EVENT_TYPES.has(eventType) || !Number.isSafeInteger(federation) || federation < 1 || federation > 7 ||
      !Number.isSafeInteger(epoch) || epoch < 0 || !SHA256.test(aggregateSha256) || !SHA256.test(payloadSha256) ||
      !Number.isSafeInteger(attempts) || attempts < 1) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_ROW_INVALID", "Leased outbox record failed schema validation.");
  }

  const payload = asPayload(row.payload);
  let actualDigest: string;
  try {
    actualDigest = sha256Hex(canonicalJson(payload));
  } catch {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_PAYLOAD_INVALID", "Outbox payload cannot be canonicalized.");
  }
  if (actualDigest !== payloadSha256) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_DIGEST_MISMATCH", "Outbox payload SHA-256 does not match its immutable digest.");
  }

  return {
    eventId,
    eventType,
    federation,
    epoch,
    aggregateSha256,
    payload,
    payloadSha256,
    attempts,
    leaseOwner,
    leaseExpiresAt: asIsoTimestamp(row.lease_expires_at, "lease_expires_at"),
    createdAt: asIsoTimestamp(row.created_at, "created_at"),
  };
}

function validateLeaseInput(workerId: string, batchSize: number, leaseSeconds: number): void {
  if (typeof workerId !== "string" || workerId.trim().length < 1 || workerId.length > 128) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_WORKER_INVALID", "workerId must contain 1..128 characters.", 422);
  }
  if (!Number.isSafeInteger(batchSize) || batchSize < 1 || batchSize > 100) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_BATCH_INVALID", "batchSize must be between 1 and 100.", 422);
  }
  if (!Number.isSafeInteger(leaseSeconds) || leaseSeconds < 5 || leaseSeconds > 3600) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_LEASE_INVALID", "leaseSeconds must be between 5 and 3600.", 422);
  }
}

/** Atomically leases available or expired events using the database SKIP LOCKED function. */
export async function leaseBookPiOutbox(
  pool: Pool,
  input: { workerId: string; batchSize?: number; leaseSeconds?: number },
): Promise<BookPiOutboxEvent[]> {
  const workerId = typeof input?.workerId === "string" ? input.workerId.trim() : "";
  const batchSize = input.batchSize ?? 25;
  const leaseSeconds = input.leaseSeconds ?? 90;
  validateLeaseInput(workerId, batchSize, leaseSeconds);

  let rows: Array<Record<string, unknown>>;
  try {
    const result = await pool.query(
      "SELECT * FROM public.msr_v2_bookpi_outbox_lease($1, $2, $3)",
      [workerId, batchSize, leaseSeconds],
    );
    rows = result.rows as Array<Record<string, unknown>>;
  } catch {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_LEASE_UNAVAILABLE", "Could not lease BookPI events from PostgreSQL.");
  }

  const events: BookPiOutboxEvent[] = [];
  for (const row of rows) {
    try {
      events.push(mapLeasedEvent(row, workerId));
    } catch (error) {
      const eventId = typeof row.event_id === "string" ? row.event_id : "";
      if (eventId) {
        try {
          await failBookPiOutbox(pool, {
            workerId,
            eventId,
            error: error instanceof Error ? error.message : "Outbox validation failed",
            retryDelaySeconds: 1,
          });
        } catch {
          // The lease expires automatically if the compensating failure update cannot run.
        }
      }
      throw error;
    }
  }
  return events;
}

/** Acknowledges only an event currently leased to the same worker. */
export async function ackBookPiOutbox(
  pool: Pool,
  input: { workerId: string; eventId: string },
): Promise<boolean> {
  const workerId = requireText(input.workerId, "workerId", 128);
  const eventId = requireText(input.eventId, "eventId");
  const result = await pool.query(
    "SELECT public.msr_v2_bookpi_outbox_ack($1, $2) AS acknowledged",
    [eventId, workerId],
  );
  return result.rows[0]?.acknowledged === true;
}

/** Releases a failed lease with bounded retry delay or a dead-letter transition. */
export async function failBookPiOutbox(
  pool: Pool,
  input: { workerId: string; eventId: string; error: string; retryDelaySeconds?: number },
): Promise<BookPiOutboxFailureStatus> {
  const workerId = requireText(input.workerId, "workerId", 128);
  const eventId = requireText(input.eventId, "eventId");
  const error = typeof input.error === "string" ? input.error.slice(0, 1024) : "BookPI delivery failed";
  const retryDelaySeconds = input.retryDelaySeconds ?? 30;
  if (!Number.isSafeInteger(retryDelaySeconds) || retryDelaySeconds < 1 || retryDelaySeconds > 3600) {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_RETRY_DELAY_INVALID", "retryDelaySeconds must be between 1 and 3600.", 422);
  }
  const result = await pool.query(
    "SELECT public.msr_v2_bookpi_outbox_fail($1, $2, $3, $4) AS status",
    [eventId, workerId, error, retryDelaySeconds],
  );
  const status = result.rows[0]?.status;
  if (status !== "pending" && status !== "dead_letter") {
    throw new BookPiOutboxError("BOOKPI_OUTBOX_LEASE_NOT_OWNED", "The event lease is expired or owned by another worker.", 409);
  }
  return status;
}
