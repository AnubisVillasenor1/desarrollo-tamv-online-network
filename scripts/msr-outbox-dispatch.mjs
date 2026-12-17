#!/usr/bin/env node
/**
 * One-shot MSR outbox dispatcher.
 * Delivery is at-least-once; receivers MUST deduplicate X-TAMV-Event-Id.
 * Required server-only env: DATABASE_URL, MSR_OUTBOX_SINK_URL (HTTPS),
 * MSR_OUTBOX_HMAC_SECRET (>= 32 UTF-8 bytes).
 * Optional: MSR_OUTBOX_BATCH_SIZE (25, max 100), MSR_OUTBOX_MAX_ATTEMPTS (8),
 * MSR_OUTBOX_TIMEOUT_MS (5000).
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { Pool } from "pg";

const LEASE_MINUTES = 5;

export function parsePositiveInt(value, fallback, max) {
  if (value === undefined || value === "") return fallback;
  if (!/^[1-9]\d*$/u.test(value)) throw new TypeError("Expected a positive integer.");
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > max) throw new RangeError("Integer exceeds supported limit.");
  return parsed;
}

export function validateSinkUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new TypeError("MSR_OUTBOX_SINK_URL must be a valid HTTPS URL."); }
  if (url.protocol !== "https:" || url.username || url.password || url.hash) {
    throw new TypeError("MSR_OUTBOX_SINK_URL must use HTTPS and contain no credentials or fragment.");
  }
  return url.toString();
}

export function signPayload(secret, timestamp, body) {
  return createHmac("sha256", secret).update(timestamp, "utf8").update(".", "utf8").update(body, "utf8").digest("hex");
}

export function verifyPayloadSignature(secret, timestamp, body, signature) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/u.test(signature)) return false;
  const expected = Buffer.from(signPayload(secret, timestamp, body), "hex");
  const actual = Buffer.from(signature, "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function configFromEnv(env = process.env) {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  if (!env.MSR_OUTBOX_HMAC_SECRET || Buffer.byteLength(env.MSR_OUTBOX_HMAC_SECRET, "utf8") < 32) {
    throw new Error("MSR_OUTBOX_HMAC_SECRET must contain at least 32 UTF-8 bytes.");
  }
  return {
    databaseUrl: env.DATABASE_URL,
    sinkUrl: validateSinkUrl(env.MSR_OUTBOX_SINK_URL ?? ""),
    secret: env.MSR_OUTBOX_HMAC_SECRET,
    batchSize: parsePositiveInt(env.MSR_OUTBOX_BATCH_SIZE, 25, 100),
    maxAttempts: parsePositiveInt(env.MSR_OUTBOX_MAX_ATTEMPTS, 8, 100),
    timeoutMs: parsePositiveInt(env.MSR_OUTBOX_TIMEOUT_MS, 5000, 60000),
  };
}

async function claimBatch(pool, batchSize, maxAttempts) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      \`WITH candidates AS (
         SELECT id FROM public.msr_outbox
          WHERE (status IN ('pending', 'failed')
            OR (status = 'processing' AND claimed_at < now() - ($3::int * interval '1 minute')))
            AND retry_count < $2
          ORDER BY created_at ASC, id ASC
          FOR UPDATE SKIP LOCKED LIMIT $1
       )
       UPDATE public.msr_outbox AS o
          SET retry_count = CASE WHEN o.status = 'processing' THEN o.retry_count + 1 ELSE o.retry_count END,
              status = 'processing', claimed_at = now(), last_error_code = NULL
         FROM candidates
        WHERE o.id = candidates.id
       RETURNING o.id, o.receipt_id, o.event_type, o.payload, o.retry_count\`,
      [batchSize, maxAttempts, LEASE_MINUTES],
    );
    await client.query(
      \`UPDATE public.msr_outbox
          SET status = 'failed', last_error_code = 'MAX_ATTEMPTS_EXCEEDED'
        WHERE status = 'processing'
          AND claimed_at < now() - ($1::int * interval '1 minute')
          AND retry_count >= $2\`,
      [LEASE_MINUTES, maxAttempts],
    );
    await client.query("COMMIT");
    return result.rows;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally { client.release(); }
}

async function setOutcome(pool, id, outcome) {
  if (outcome.ok) {
    await pool.query(
      \`UPDATE public.msr_outbox
          SET status = 'dispatched', dispatched_at = now(), claimed_at = NULL, last_error_code = NULL
        WHERE id = $1 AND status = 'processing'\`,
      [id],
    );
    return;
  }
  await pool.query(
    \`UPDATE public.msr_outbox
        SET status = 'failed', retry_count = retry_count + 1, claimed_at = NULL, last_error_code = $2
      WHERE id = $1 AND status = 'processing'\`,
    [id, outcome.code],
  );
}

async function deliver(config, row) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({
    schema: "tamv-msr-outbox-event/v1",
    eventId: String(row.id),
    eventType: row.event_type,
    receiptId: row.receipt_id,
    payload: row.payload,
  });
  const signature = signPayload(config.secret, timestamp, body);
  try {
    const response = await fetch(config.sinkUrl, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(config.timeoutMs),
      headers: {
        "content-type": "application/json", "cache-control": "no-store",
        "x-tamv-event-id": String(row.id), "x-tamv-signature-algorithm": "HMAC-SHA256",
        "x-tamv-signature-timestamp": timestamp, "x-tamv-signature": signature,
      },
      body,
    });
    return response.ok ? { ok: true } : { ok: false, code: \`SINK_HTTP_\${response.status}\` };
  } catch (error) {
    return { ok: false, code: error?.name === "TimeoutError" ? "SINK_TIMEOUT" : "SINK_UNREACHABLE" };
  }
}

export async function dispatchOnce(config) {
  const pool = new Pool({ connectionString: config.databaseUrl, max: 2, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000 });
  const summary = { claimed: 0, dispatched: 0, failed: 0 };
  try {
    const rows = await claimBatch(pool, config.batchSize, config.maxAttempts);
    summary.claimed = rows.length;
    for (const row of rows) {
      const outcome = await deliver(config, row);
      await setOutcome(pool, row.id, outcome);
      if (outcome.ok) summary.dispatched += 1;
      else summary.failed += 1;
    }
    return summary;
  } finally { await pool.end(); }
}

const invokedPath = process.argv[1] ? new URL(\`file://\${process.argv[1]}\`).pathname : "";
if (process.argv[1] && new URL(import.meta.url).pathname === invokedPath) {
  try {
    const result = await dispatchOnce(configFromEnv());
    process.stdout.write(\`\${JSON.stringify({ ok: result.failed === 0, ...result })}\\n\`);
    if (result.failed > 0) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(\`\${JSON.stringify({ ok: false, error: error instanceof Error ? error.message : "unknown error" })}\\n\`);
    process.exitCode = 1;
  }
}
