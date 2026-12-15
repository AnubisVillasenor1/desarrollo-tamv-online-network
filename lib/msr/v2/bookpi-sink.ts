import { createHash, randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";

import { canonicalJson, sha256Hex } from "./canonical.ts";
import {
  failBookPiOutbox,
  leaseBookPiOutbox,
  type BookPiOutboxEvent,
} from "./bookpi-outbox.ts";

const BOOKPI_ACTOR_ID = "system:msr-f-federation";
const BOOKPI_ZERO_HASH = "0".repeat(64);
const BOOKPI_TABLE_LOCK = "bookpi:bookpi_events";
const SHA256 = /^[a-f0-9]{64}$/u;

export class BookPiSinkError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 503) {
    super(message);
    this.name = "BookPiSinkError";
    this.code = code;
    this.status = status;
  }
}

export interface BookPiDispatchInput {
  workerId: string;
  batchSize?: number;
  leaseSeconds?: number;
  retryDelaySeconds?: number;
}

export interface BookPiDispatchItem {
  outboxEventId: string;
  status: "dispatched" | "duplicate" | "failed";
  bookPiEventId?: string;
  bookPiSequence?: number;
  errorCode?: string;
}

export interface BookPiDispatchResult {
  leased: number;
  dispatched: number;
  duplicates: number;
  failed: number;
  items: BookPiDispatchItem[];
}

interface BookPiCore {
  type: string;
  id: string;
  sequence: number;
  prevHash: string;
  timestamp: string;
  actorId: string;
  header: {
    type: string;
    source: "TAMV_MSR_F";
    protocol: "tamv-federation-v1";
    hehepcontext: { hexagon: string; domain: "MSR-F" };
  };
  payload: Record<string, unknown>;
  schemaVersion: string;
  meta: Record<string, unknown>;
}

function requireIntegritySecret(value: unknown): string {
  if (typeof value !== "string" || value.length < 32) {
    throw new BookPiSinkError(
      "BOOKPI_INTEGRITY_SECRET_NOT_CONFIGURED",
      "BOOKPI_INTEGRITY_SECRET must be configured with at least 32 characters.",
      503,
    );
  }
  return value;
}

function eventCore(value: BookPiCore): string {
  // Must remain byte-compatible with services/isabella/src/bookpi/crypto.ts.
  return canonicalJson({
    type: value.type,
    id: value.id,
    sequence: value.sequence,
    prevHash: value.prevHash,
    timestamp: value.timestamp,
    ...(value.actorId ? { actorId: value.actorId } : {}),
    header: value.header,
    payload: value.payload,
    schemaVersion: value.schemaVersion,
    meta: value.meta,
  });
}

function eventIntegrity(hash: string, secret: string): string {
  return createHash("sha3-512").update(`${secret}:${hash}`, "utf8").digest("hex");
}

function timestampIso(value: unknown): string {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) {
    throw new BookPiSinkError("BOOKPI_SINK_TIMESTAMP_INVALID", "Existing BookPI event timestamp is invalid.");
  }
  return date.toISOString();
}

function buildCore(
  event: BookPiOutboxEvent,
  identity: { id: string; sequence: number; prevHash: string; timestamp: string },
): BookPiCore {
  const schemaVersion = event.payload.schema;
  if (typeof schemaVersion !== "string" || schemaVersion.length < 1 || schemaVersion.length > 128) {
    throw new BookPiSinkError("BOOKPI_SINK_SCHEMA_INVALID", "Outbox event is missing a valid BookPI schema identifier.", 422);
  }
  return {
    type: event.eventType,
    id: identity.id,
    sequence: identity.sequence,
    prevHash: identity.prevHash,
    timestamp: identity.timestamp,
    actorId: BOOKPI_ACTOR_ID,
    header: {
      type: event.eventType,
      source: "TAMV_MSR_F",
      protocol: "tamv-federation-v1",
      hehepcontext: {
        hexagon: `F${event.federation}`,
        domain: "MSR-F",
      },
    },
    payload: event.payload,
    schemaVersion,
    meta: {
      source_event_id: event.eventId,
      source: "tamv-msr-f",
      aggregate_sha256: event.aggregateSha256,
      outbox_event_type: event.eventType,
    },
  };
}

async function dispatchOne(
  pool: Pool,
  event: BookPiOutboxEvent,
  workerId: string,
  secret: string,
): Promise<{ status: "dispatched" | "duplicate"; bookPiEventId: string; bookPiSequence: number }> {
  const client: PoolClient = await pool.connect();
  let began = false;
  try {
    await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
    began = true;
    await client.query("SET LOCAL lock_timeout = '5000ms'");
    await client.query("SET LOCAL statement_timeout = '20000ms'");
    await client.query("SELECT set_config('app.actor_id', $1, true)", [BOOKPI_ACTOR_ID]);
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [BOOKPI_TABLE_LOCK]);

    const chainCheck = await client.query(
      "SELECT valid, checked_events FROM public.bookpi_validate_actor_chain($1, $2)",
      [BOOKPI_ACTOR_ID, secret],
    );
    if (chainCheck.rows[0]?.valid !== true) {
      throw new BookPiSinkError("BOOKPI_CHAIN_INTEGRITY_FAILURE", "The actor-scoped BookPI chain failed integrity verification.", 503);
    }

    const existingResult = await client.query(
      `SELECT id, type, sequence, prev_hash, timestamp, actor_id, payload,
              schema_version, meta, header, hash, integrity, canonical
         FROM public.bookpi_events
        WHERE actor_id=$1 AND meta->>'source_event_id'=$2
        LIMIT 1 FOR KEY SHARE`,
      [BOOKPI_ACTOR_ID, event.eventId],
    );

    let status: "dispatched" | "duplicate";
    let bookPiEventId: string;
    let bookPiSequence: number;

    if (existingResult.rows[0]) {
      const row = existingResult.rows[0];
      const sequence = Number(row.sequence);
      if (!Number.isSafeInteger(sequence) || sequence < 1) {
        throw new BookPiSinkError("BOOKPI_EXISTING_SEQUENCE_INVALID", "Existing BookPI event sequence is invalid.");
      }
      const core = buildCore(event, {
        id: String(row.id),
        sequence,
        prevHash: String(row.prev_hash),
        timestamp: timestampIso(row.timestamp),
      });
      const canonical = eventCore(core);
      const hash = sha256Hex(canonical);
      const integrity = eventIntegrity(hash, secret);
      if (row.actor_id !== BOOKPI_ACTOR_ID || row.type !== event.eventType ||
          row.canonical !== canonical || row.hash !== hash || row.integrity !== integrity) {
        throw new BookPiSinkError("BOOKPI_SOURCE_EVENT_CONFLICT", "A prior BookPI event with this outbox ID has different canonical content.", 409);
      }
      status = "duplicate";
      bookPiEventId = String(row.id);
      bookPiSequence = sequence;
    } else {
      const lastResult = await client.query(
        `SELECT id, sequence, hash, integrity, canonical
           FROM public.bookpi_events
          WHERE actor_id=$1
          ORDER BY sequence DESC
          LIMIT 1 FOR KEY SHARE`,
        [BOOKPI_ACTOR_ID],
      );
      const last = lastResult.rows[0];
      let sequence = 1;
      let prevHash = BOOKPI_ZERO_HASH;
      if (last) {
        const lastSequence = Number(last.sequence);
        if (!Number.isSafeInteger(lastSequence) || lastSequence < 1 ||
            typeof last.hash !== "string" || !SHA256.test(last.hash) ||
            typeof last.canonical !== "string" || sha256Hex(last.canonical) !== last.hash ||
            last.integrity !== eventIntegrity(last.hash, secret)) {
          throw new BookPiSinkError("BOOKPI_CHAIN_HEAD_INVALID", "The current BookPI chain head failed integrity verification.");
        }
        sequence = lastSequence + 1;
        prevHash = last.hash;
      }
      if (!Number.isSafeInteger(sequence)) {
        throw new BookPiSinkError("BOOKPI_SEQUENCE_EXHAUSTED", "BookPI actor sequence is exhausted.");
      }

      const id = randomUUID();
      const timestamp = new Date().toISOString();
      const core = buildCore(event, { id, sequence, prevHash, timestamp });
      const canonical = eventCore(core);
      const hash = sha256Hex(canonical);
      const integrity = eventIntegrity(hash, secret);
      await client.query(
        `INSERT INTO public.bookpi_events
          (id, type, sequence, prev_hash, timestamp, actor_id, payload, schema_version,
           meta, header, hash, integrity, canonical)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9::jsonb,$10::jsonb,$11,$12,$13)`,
        [
          core.id,
          core.type,
          core.sequence,
          core.prevHash,
          core.timestamp,
          core.actorId,
          JSON.stringify(core.payload),
          core.schemaVersion,
          JSON.stringify(core.meta),
          JSON.stringify(core.header),
          hash,
          integrity,
          canonical,
        ],
      );
      status = "dispatched";
      bookPiEventId = id;
      bookPiSequence = sequence;
    }

    const ack = await client.query(
      `UPDATE public.msr_v2_bookpi_outbox
          SET status='dispatched',
              delivered_at=clock_timestamp(),
              lease_owner=NULL,
              lease_expires_at=NULL,
              last_error=NULL
        WHERE event_id=$1
          AND status='processing'
          AND lease_owner=$2
          AND lease_expires_at > clock_timestamp()
        RETURNING event_id`,
      [event.eventId, workerId],
    );
    if (ack.rows.length !== 1) {
      throw new BookPiSinkError("BOOKPI_OUTBOX_LEASE_LOST", "The BookPI outbox lease expired or was reclaimed before commit.", 409);
    }

    await client.query("COMMIT");
    began = false;
    return { status, bookPiEventId, bookPiSequence };
  } catch (error) {
    if (began) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original failure */ }
    }
    if (error instanceof BookPiSinkError) throw error;
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "";
    if (code === "23505") {
      throw new BookPiSinkError("BOOKPI_SEQUENCE_CONFLICT", "A concurrent BookPI append collided with an actor sequence or source event ID.", 409);
    }
    throw new BookPiSinkError("BOOKPI_SINK_PERSISTENCE_FAILED", "BookPI append and outbox acknowledgement rolled back atomically.", 503);
  } finally {
    client.release();
  }
}

/**
 * Leases a batch, appends each event into the actor-scoped BookPI ledger,
 * and acknowledges the outbox event in the same PostgreSQL transaction.
 * Delivery is exactly-once within this database transaction boundary; external
 * exports or replicas remain downstream at-least-once consumers.
 */
export async function dispatchBookPiOutboxBatch(
  pool: Pool,
  input: BookPiDispatchInput,
  configuredSecret = process.env.BOOKPI_INTEGRITY_SECRET,
): Promise<BookPiDispatchResult> {
  const secret = requireIntegritySecret(configuredSecret);
  const workerId = typeof input?.workerId === "string" ? input.workerId.trim() : "";
  if (!workerId || workerId.length > 128) {
    throw new BookPiSinkError("BOOKPI_WORKER_INVALID", "workerId must contain 1..128 characters.", 422);
  }

  const leased = await leaseBookPiOutbox(pool, {
    workerId,
    batchSize: input.batchSize,
    leaseSeconds: input.leaseSeconds,
  });
  const result: BookPiDispatchResult = {
    leased: leased.length,
    dispatched: 0,
    duplicates: 0,
    failed: 0,
    items: [],
  };

  for (const event of leased) {
    try {
      const delivered = await dispatchOne(pool, event, workerId, secret);
      if (delivered.status === "duplicate") result.duplicates += 1;
      else result.dispatched += 1;
      result.items.push({
        outboxEventId: event.eventId,
        status: delivered.status,
        bookPiEventId: delivered.bookPiEventId,
        bookPiSequence: delivered.bookPiSequence,
      });
    } catch (error) {
      result.failed += 1;
      let errorCode = error instanceof BookPiSinkError ? error.code : "BOOKPI_SINK_UNKNOWN";
      try {
        await failBookPiOutbox(pool, {
          workerId,
          eventId: event.eventId,
          error: errorCode,
          retryDelaySeconds: input.retryDelaySeconds ?? 30,
        });
      } catch (failError) {
        if (failError instanceof Error && "code" in failError) errorCode = String((failError as { code: unknown }).code);
      }
      result.items.push({
        outboxEventId: event.eventId,
        status: "failed",
        errorCode,
      });
    }
  }
  return result;
}
