import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  ackBookPiOutbox,
  failBookPiOutbox,
  leaseBookPiOutbox,
} from "../lib/msr/v2/bookpi-outbox.ts";
import { canonicalJson, sha256Hex } from "../lib/msr/v2/canonical.ts";

function sampleRow(overrides = {}) {
  const payload = {
    schema: "tamv.msr-f-hwm/v1",
    eventId: "msr-f/hwm/1/validator-1/3/9",
    stateHash: "a".repeat(64),
  };
  return {
    event_id: payload.eventId,
    event_type: "MSR_F_HWM_ADVANCED",
    federation_id: 1,
    epoch: 3,
    aggregate_sha256: "a".repeat(64),
    payload,
    payload_sha256: sha256Hex(canonicalJson(payload)),
    attempts: 1,
    lease_expires_at: new Date("2026-12-15T12:00:00.000Z"),
    created_at: new Date("2026-12-15T11:58:00.000Z"),
    ...overrides,
  };
}

function fakePool({ rows = [sampleRow()], acknowledged = true, failureStatus = "pending" } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql.includes("msr_v2_bookpi_outbox_lease")) return { rows };
      if (sql.includes("msr_v2_bookpi_outbox_ack")) return { rows: [{ acknowledged }] };
      if (sql.includes("msr_v2_bookpi_outbox_fail")) return { rows: [{ status: failureStatus }] };
      throw new Error("Unexpected BookPI outbox SQL: " + sql);
    },
  };
}

test("leases a bounded BookPI batch and verifies immutable payload digest", async () => {
  const pool = fakePool();
  const events = await leaseBookPiOutbox(pool, { workerId: "worker-a", batchSize: 10, leaseSeconds: 60 });
  assert.equal(events.length, 1);
  assert.equal(events[0].eventId, "msr-f/hwm/1/validator-1/3/9");
  assert.equal(events[0].leaseOwner, "worker-a");
  assert.equal(events[0].attempts, 1);
  assert.equal(events[0].payload.schema, "tamv.msr-f-hwm/v1");
  assert.match(pool.calls[0].sql, /msr_v2_bookpi_outbox_lease/u);
  assert.deepEqual(pool.calls[0].values, ["worker-a", 10, 60]);
});

test("rejects corrupted payload digests and releases the lease for retry", async () => {
  const pool = fakePool({ rows: [sampleRow({ payload_sha256: "f".repeat(64) })] });
  await assert.rejects(
    leaseBookPiOutbox(pool, { workerId: "worker-a" }),
    (error) => error.code === "BOOKPI_OUTBOX_DIGEST_MISMATCH",
  );
  assert.ok(pool.calls.some((call) => call.sql.includes("msr_v2_bookpi_outbox_fail")));
});

test("acknowledgement is bound to the worker lease result", async () => {
  const owned = fakePool({ acknowledged: true });
  assert.equal(await ackBookPiOutbox(owned, { workerId: "worker-a", eventId: "event-1" }), true);
  assert.deepEqual(owned.calls[0].values, ["event-1", "worker-a"]);

  const expired = fakePool({ acknowledged: false });
  assert.equal(await ackBookPiOutbox(expired, { workerId: "worker-b", eventId: "event-1" }), false);
});

test("failed deliveries retry or dead-letter according to database state", async () => {
  const retry = fakePool({ failureStatus: "pending" });
  assert.equal(await failBookPiOutbox(retry, {
    workerId: "worker-a", eventId: "event-1", error: "temporary", retryDelaySeconds: 15,
  }), "pending");

  const dead = fakePool({ failureStatus: "dead_letter" });
  assert.equal(await failBookPiOutbox(dead, {
    workerId: "worker-a", eventId: "event-2", error: "terminal",
  }), "dead_letter");
});

test("worker contract bounds inputs and requires the dedicated internal token", async () => {
  await assert.rejects(
    leaseBookPiOutbox(fakePool(), { workerId: "", batchSize: 500 }),
    (error) => error.code === "BOOKPI_OUTBOX_WORKER_INVALID",
  );
  await assert.rejects(
    leaseBookPiOutbox(fakePool(), { workerId: "worker-a", leaseSeconds: 2 }),
    (error) => error.code === "BOOKPI_OUTBOX_LEASE_INVALID",
  );

  const route = await readFile(new URL("../app/api/v2/msr/federation/bookpi/outbox/[action]/route.ts", import.meta.url), "utf8");
  assert.match(route, /TAMV_BOOKPI_OUTBOX_TOKEN/u);
  assert.match(route, /authorizeEvolutionApi/u);
  assert.match(route, /leaseBookPiOutbox/u);
  assert.match(route, /ackBookPiOutbox/u);
  assert.match(route, /failBookPiOutbox/u);
  assert.match(route, /no-store/u);
});
