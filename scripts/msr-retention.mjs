#!/usr/bin/env node
/**
 * One-shot MSR v2 retention worker.
 *
 * Dry-run by default: only reports candidates. Destructive deletion requires
 * the explicit `--apply` flag and an explicit `MSR_RETENTION_DAYS` window.
 * Receipt deletion stays disabled unless `MSR_RETENTION_RECEIPT_DAYS` is set,
 * and never deletes a receipt that still has a non-expiring outbox row.
 *
 * Required env: DATABASE_URL, MSR_RETENTION_DAYS (1-3650).
 * Optional env: MSR_RETENTION_RECEIPT_DAYS (1-3650), MSR_RETENTION_ACTOR.
 *
 * Apply runs are recorded in public.msr_retention_runs (counts and cutoffs
 * only; no payloads or personal data). This worker is not a scheduler and does
 * not prove backup or legal retention compliance.
 */
import { Pool } from "pg";

export const MAX_RETENTION_DAYS = 3650;
export const DEFAULT_ACTOR = "system:msr-retention";

export function parseRetentionPositiveInt(value, name, { required = true } = {}) {
  if (value === undefined || value === "") {
    if (!required) return null;
    throw new TypeError(`${name} is required.`);
  }
  const text = String(value);
  if (!/^[1-9]\d*$/u.test(text)) throw new TypeError(`${name} must be a positive integer.`);
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed > MAX_RETENTION_DAYS) {
    throw new RangeError(`${name} exceeds supported limit ${MAX_RETENTION_DAYS}.`);
  }
  return parsed;
}

export function configFromEnv(env = process.env, argv = []) {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  const days = parseRetentionPositiveInt(env.MSR_RETENTION_DAYS, "MSR_RETENTION_DAYS");
  const receiptDays = parseRetentionPositiveInt(env.MSR_RETENTION_RECEIPT_DAYS, "MSR_RETENTION_RECEIPT_DAYS", {
    required: false,
  });
  const actor = (env.MSR_RETENTION_ACTOR ?? DEFAULT_ACTOR).trim();
  if (!actor || actor.length > 128) throw new Error("MSR_RETENTION_ACTOR must contain 1-128 characters.");
  const allowed = new Set(["--apply", "--json"]);
  for (const arg of argv) {
    if (!allowed.has(arg)) throw new Error(`Unknown argument: ${arg}`);
  }
  return {
    databaseUrl: env.DATABASE_URL,
    days,
    receiptDays,
    actor,
    apply: argv.includes("--apply"),
    json: argv.includes("--json"),
  };
}

export function computeCutoffs(now, config) {
  const dayMs = 86_400_000;
  const iso = (days) => new Date(now.getTime() - days * dayMs).toISOString();
  return {
    idempotency: iso(config.days),
    outbox: iso(config.days),
    receipts: config.receiptDays === null ? null : iso(config.receiptDays),
  };
}

function toCount(value) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

async function countCandidates(client, cutoffs) {
  const result = await client.query(
    `SELECT
       (SELECT count(*)::bigint
          FROM public.msr_idempotency_keys
         WHERE status = 'completed'
           AND updated_at < $1::timestamptz) AS idempotency_candidates,
       (SELECT count(*)::bigint
          FROM public.msr_outbox
         WHERE status = 'dispatched'
           AND dispatched_at IS NOT NULL
           AND dispatched_at < $2::timestamptz) AS outbox_candidates,
       (SELECT count(*)::bigint
          FROM public.msr_receipts AS r
         WHERE $3::timestamptz IS NOT NULL
           AND r.created_at < $3::timestamptz
           AND NOT EXISTS (
             SELECT 1 FROM public.msr_outbox AS o
              WHERE o.receipt_id = r.id
                AND NOT (o.status = 'dispatched'
                         AND o.dispatched_at IS NOT NULL
                         AND o.dispatched_at < $2::timestamptz)
           )) AS receipt_candidates`,
    [cutoffs.idempotency, cutoffs.outbox, cutoffs.receipts],
  );
  const row = result.rows[0] ?? {};
  return {
    idempotency: toCount(row.idempotency_candidates),
    outbox: toCount(row.outbox_candidates),
    receipts: toCount(row.receipt_candidates),
  };
}

export async function runRetention(pool, config, now = new Date()) {
  const cutoffs = computeCutoffs(now, config);
  const client = await pool.connect();
  try {
    await client.query(config.apply ? "BEGIN" : "BEGIN READ ONLY");
    await client.query("SET LOCAL lock_timeout = '5s'");
    const candidates = await countCandidates(client, cutoffs);
    let deleted = null;
    if (config.apply) {
      const outboxResult = await client.query(
        `DELETE FROM public.msr_outbox
          WHERE status = 'dispatched'
            AND dispatched_at IS NOT NULL
            AND dispatched_at < $1::timestamptz`,
        [cutoffs.outbox],
      );
      const deletedOutbox = toCount(outboxResult.rowCount);
      let deletedReceipts = 0;
      if (cutoffs.receipts !== null) {
        const receiptsResult = await client.query(
          `DELETE FROM public.msr_receipts AS r
            WHERE r.created_at < $1::timestamptz
              AND NOT EXISTS (
                SELECT 1 FROM public.msr_outbox AS o WHERE o.receipt_id = r.id
              )`,
          [cutoffs.receipts],
        );
        deletedReceipts = toCount(receiptsResult.rowCount);
      }
      const idempotencyResult = await client.query(
        `DELETE FROM public.msr_idempotency_keys
          WHERE status = 'completed'
            AND updated_at < $1::timestamptz`,
        [cutoffs.idempotency],
      );
      const deletedIdempotency = toCount(idempotencyResult.rowCount);
      deleted = {
        idempotency: deletedIdempotency,
        outbox: deletedOutbox,
        receipts: deletedReceipts,
      };
      if (
        deleted.idempotency > candidates.idempotency ||
        deleted.outbox > candidates.outbox ||
        deleted.receipts > candidates.receipts
      ) {
        throw new Error("RETENTION_COUNT_INCONSISTENT");
      }
      await client.query(
        `INSERT INTO public.msr_retention_runs
           (actor, idempotency_cutoff, outbox_cutoff, receipts_cutoff,
            idempotency_candidates, outbox_candidates, receipt_candidates,
            idempotency_deleted, outbox_deleted, receipts_deleted)
         VALUES ($1, $2::timestamptz, $3::timestamptz, $4::timestamptz,
                 $5, $6, $7, $8, $9, $10)`,
        [
          config.actor,
          cutoffs.idempotency,
          cutoffs.outbox,
          cutoffs.receipts,
          candidates.idempotency,
          candidates.outbox,
          candidates.receipts,
          deleted.idempotency,
          deleted.outbox,
          deleted.receipts,
        ],
      );
    }
    await client.query("COMMIT");
    return {
      mode: config.apply ? "apply" : "dry_run",
      actor: config.actor,
      cutoffs,
      candidates,
      deleted,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

const invokedPath = process.argv[1] ? new URL(`file://${process.argv[1]}`).pathname : "";
if (process.argv[1] && new URL(import.meta.url).pathname === invokedPath) {
  let pool;
  try {
    const config = configFromEnv(process.env, process.argv.slice(2));
    pool = new Pool({
      connectionString: config.databaseUrl,
      max: 1,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });
    const result = await runRetention(pool, config);
    const output = {
      ok: true,
      ...result,
      note:
        result.mode === "dry_run"
          ? "Dry-run sin cambios; usar --apply para borrar candidatos."
          : "Borrado aplicado dentro de una transacción y registrado en msr_retention_runs.",
    };
    if (config.json) process.stdout.write(`${JSON.stringify(output)}\n`);
    else {
      process.stdout.write(
        `MSR retention ${result.mode}: candidates=${JSON.stringify(result.candidates)} deleted=${JSON.stringify(result.deleted)}\n`,
      );
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : "MSR retention failed"}\n`);
    process.exitCode = 1;
  } finally {
    await pool?.end().catch(() => undefined);
  }
}
