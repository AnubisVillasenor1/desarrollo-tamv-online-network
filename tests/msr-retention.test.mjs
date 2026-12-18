import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  computeCutoffs,
  configFromEnv,
  parseRetentionPositiveInt,
  runRetention,
} from "../scripts/msr-retention.mjs";

const BASE_ENV = {
  DATABASE_URL: "postgres://tamv:example@localhost:5432/tamv",
  MSR_RETENTION_DAYS: "30",
};

function fakePool({ counts = { idempotency_candidates: "3", outbox_candidates: "2", receipt_candidates: "1" }, deletions = {}, failOn } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (failOn && failOn(sql)) throw new Error("fake-db-failure");
      if (sql.includes("AS idempotency_candidates")) return { rows: [counts] };
      if (sql.startsWith("DELETE FROM public.msr_outbox")) return { rowCount: deletions.outbox ?? 0 };
      if (sql.startsWith("DELETE FROM public.msr_receipts")) return { rowCount: deletions.receipts ?? 0 };
      if (sql.startsWith("DELETE FROM public.msr_idempotency_keys")) return { rowCount: deletions.idempotency ?? 0 };
      return { rows: [], rowCount: 0 };
    },
    release() {
      calls.push({ release: true });
    },
  };
  return { pool: { connect: async () => client }, calls };
}

test("retention configuration requires DB and explicit positive bounded days", () => {
  assert.equal(configFromEnv(BASE_ENV).days, 30);
  assert.equal(configFromEnv(BASE_ENV).receiptDays, null);
  assert.equal(configFromEnv(BASE_ENV).apply, false);
  assert.equal(configFromEnv(BASE_ENV).actor, "system:msr-retention");
  assert.equal(configFromEnv({ ...BASE_ENV, MSR_RETENTION_RECEIPT_DAYS: "365" }).receiptDays, 365);
  assert.equal(configFromEnv(BASE_ENV, ["--apply"]).apply, true);
  assert.throws(() => configFromEnv({ ...BASE_ENV, DATABASE_URL: "" }), /DATABASE_URL/u);
  assert.throws(() => configFromEnv({ DATABASE_URL: BASE_ENV.DATABASE_URL }), /MSR_RETENTION_DAYS/u);
  assert.throws(() => configFromEnv({ ...BASE_ENV, MSR_RETENTION_DAYS: "0" }), /positive integer/u);
  assert.throws(() => configFromEnv({ ...BASE_ENV, MSR_RETENTION_DAYS: "3651" }), /limit/u);
  assert.throws(() => configFromEnv({ ...BASE_ENV, MSR_RETENTION_RECEIPT_DAYS: "abc" }), /positive integer/u);
  assert.throws(() => configFromEnv(BASE_ENV, ["--force"]), /Unknown argument/u);
  assert.throws(() => configFromEnv({ ...BASE_ENV, MSR_RETENTION_ACTOR: "   " }), /1-128/u);
  assert.equal(parseRetentionPositiveInt(undefined, "X", { required: false }), null);
});

test("cutoffs are exact UTC instants and receipts cutoff is absent unless configured", () => {
  const now = new Date("2026-12-17T12:00:00.000Z");
  assert.deepEqual(computeCutoffs(now, { days: 30, receiptDays: null }), {
    idempotency: "2026-11-17T12:00:00.000Z",
    outbox: "2026-11-17T12:00:00.000Z",
    receipts: null,
  });
  assert.deepEqual(computeCutoffs(now, { days: 30, receiptDays: 365 }), {
    idempotency: "2026-11-17T12:00:00.000Z",
    outbox: "2026-11-17T12:00:00.000Z",
    receipts: "2025-12-17T12:00:00.000Z",
  });
});

test("dry-run only reads candidates inside a read-only transaction and never mutates", async () => {
  const { pool, calls } = fakePool();
  const result = await runRetention(
    pool,
    { days: 30, receiptDays: null, actor: "system:msr-retention", apply: false },
    new Date("2026-12-17T12:00:00.000Z"),
  );
  assert.equal(result.mode, "dry_run");
  assert.equal(result.deleted, null);
  assert.deepEqual(result.candidates, { idempotency: 3, outbox: 2, receipts: 1 });
  assert.equal(calls[0].sql, "BEGIN READ ONLY");
  assert.ok(calls.some((call) => call.sql.includes("AS idempotency_candidates")));
  assert.equal(calls.some((call) => call.sql?.startsWith("DELETE")), false);
  assert.equal(calls.some((call) => call.sql?.startsWith("INSERT")), false);
  assert.equal(calls.at(-2).sql, "COMMIT");
  assert.equal(calls.at(-1).release, true);
});

test("apply deletes outbox then receipts then idempotency and records an audit row", async () => {
  const { pool, calls } = fakePool({
    counts: { idempotency_candidates: "3", outbox_candidates: "2", receipt_candidates: "1" },
    deletions: { idempotency: 3, outbox: 2, receipts: 1 },
  });
  const result = await runRetention(
    pool,
    { days: 30, receiptDays: 365, actor: "ops@example", apply: true },
    new Date("2026-12-17T12:00:00.000Z"),
  );
  assert.equal(result.mode, "apply");
  assert.deepEqual(result.deleted, { idempotency: 3, outbox: 2, receipts: 1 });
  const statements = calls.map((call) => call.sql);
  const outboxIndex = statements.findIndex((sql) => sql.startsWith("DELETE FROM public.msr_outbox"));
  const receiptsIndex = statements.findIndex((sql) => sql.startsWith("DELETE FROM public.msr_receipts"));
  const idempotencyIndex = statements.findIndex((sql) => sql.startsWith("DELETE FROM public.msr_idempotency_keys"));
  const auditIndex = statements.findIndex((sql) => sql.includes("INSERT INTO public.msr_retention_runs"));
  assert.ok(outboxIndex >= 0 && receiptsIndex > outboxIndex && idempotencyIndex > receiptsIndex);
  assert.ok(auditIndex > idempotencyIndex);
  assert.match(statements[receiptsIndex], /NOT EXISTS/u);
  const auditCall = calls[auditIndex];
  assert.deepEqual(auditCall.params.slice(0, 3), [
    "ops@example",
    "2026-11-17T12:00:00.000Z",
    "2026-11-17T12:00:00.000Z",
  ]);
  assert.equal(auditCall.params[3], "2025-12-17T12:00:00.000Z");
  assert.deepEqual(auditCall.params.slice(4), [3, 2, 1, 3, 2, 1]);
  assert.equal(calls.at(-2).sql, "COMMIT");
});

test("without receipt retention days receipts are not deleted and cutoff stays null", async () => {
  const { pool, calls } = fakePool({
    counts: { idempotency_candidates: "1", outbox_candidates: "1", receipt_candidates: "0" },
    deletions: { idempotency: 1, outbox: 1, receipts: 0 },
  });
  const result = await runRetention(
    pool,
    { days: 7, receiptDays: null, actor: "system:msr-retention", apply: true },
    new Date("2026-12-17T12:00:00.000Z"),
  );
  assert.equal(result.deleted.receipts, 0);
  assert.equal(result.cutoffs.receipts, null);
  assert.equal(calls.some((call) => call.sql?.startsWith("DELETE FROM public.msr_receipts")), false);
  const countCall = calls.find((call) => call.sql.includes("AS idempotency_candidates"));
  assert.equal(countCall.params[2], null);
});

test("inconsistent counts or database failures roll back and propagate", async () => {
  const inconsistent = fakePool({
    counts: { idempotency_candidates: "1", outbox_candidates: "1", receipt_candidates: "0" },
    deletions: { idempotency: 2, outbox: 1, receipts: 0 },
  });
  await assert.rejects(
    () => runRetention(inconsistent.pool, { days: 30, receiptDays: null, actor: "a", apply: true }),
    /RETENTION_COUNT_INCONSISTENT/u,
  );
  assert.ok(inconsistent.calls.some((call) => call.sql === "ROLLBACK"));
  assert.equal(inconsistent.calls.at(-1).release, true);

  const failing = fakePool({ failOn: (sql) => sql.includes("AS idempotency_candidates") });
  await assert.rejects(
    () => runRetention(failing.pool, { days: 30, receiptDays: null, actor: "a", apply: true }),
    /fake-db-failure/u,
  );
  assert.ok(failing.calls.some((call) => call.sql === "ROLLBACK"));
  assert.equal(failing.calls.at(-1).release, true);
});

test("migrations 0049 and 0050 support authorized receipts and auditable retention", () => {
  const authorized = readFileSync(new URL("../migrations/0049_msr_receipts_authorized_state.sql", import.meta.url), "utf8");
  assert.match(authorized, /DROP CONSTRAINT IF EXISTS msr_receipts_evidence_state_check/u);
  assert.match(authorized, /CHECK \(evidence_state IN \('AUTHORIZED', 'MANUAL_REVIEW', 'COMMITTED', 'FINALIZED', 'REJECTED'\)\)/u);
  const retention = readFileSync(new URL("../migrations/0050_msr_retention_audit.sql", import.meta.url), "utf8");
  assert.match(retention, /CREATE TABLE IF NOT EXISTS public\.msr_retention_runs/u);
  assert.match(retention, /CREATE INDEX IF NOT EXISTS idx_msr_outbox_dispatched_at/u);
  assert.match(retention, /CREATE INDEX IF NOT EXISTS idx_msr_idempotency_completed_updated/u);
  assert.doesNotMatch(authorized, /^(BEGIN|COMMIT);/mu);
  assert.doesNotMatch(retention, /^(BEGIN|COMMIT);/mu);
});
