import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { dispatchBookPiOutboxBatch } from "../lib/msr/v2/bookpi-sink.ts";
import { canonicalJson, sha256Hex } from "../lib/msr/v2/canonical.ts";

const secret = "bookpi-test-integrity-secret-0123456789";
const payload = {
  schema: "tamv.msr-f-certificate/v1",
  eventId: "msr-f/certificate/" + "a".repeat(64),
  federation: 1,
  epoch: 3,
  lane: "strong_k1",
  parent: "genesis",
  child: "b".repeat(64),
  slot: 0,
  certificateHash: "a".repeat(64),
  signers: ["validator-a", "validator-b"],
  signatures: [],
};
const event = {
  event_id: payload.eventId,
  event_type: "MSR_F_CERTIFIED",
  federation_id: 1,
  epoch: 3,
  aggregate_sha256: "a".repeat(64),
  payload,
  payload_sha256: sha256Hex(canonicalJson(payload)),
  attempts: 1,
  lease_owner: "worker-a",
  lease_expires_at: new Date("2026-12-15T12:00:00.000Z"),
  created_at: new Date("2026-12-15T11:58:00.000Z"),
};

function fakePool({ chainValid = true, ackAllowed = true } = {}) {
  const persisted = [];
  const commits = [];
  const rollbacks = [];
  const poolCalls = [];

  return {
    persisted,
    commits,
    rollbacks,
    poolCalls,
    async query(sql, values = []) {
      poolCalls.push({ sql, values });
      if (sql.includes("msr_v2_bookpi_outbox_lease")) return { rows: [{ ...event }] };
      if (sql.includes("msr_v2_bookpi_outbox_fail")) return { rows: [{ status: "pending" }] };
      throw new Error("Unexpected pool query: " + sql);
    },
    async connect() {
      let pendingInsert = null;
      return {
        async query(sql, values = []) {
          poolCalls.push({ sql, values });
          if (/^BEGIN|^SET LOCAL|^COMMIT|^ROLLBACK/u.test(sql)) {
            if (sql === "COMMIT") {
              if (pendingInsert) persisted.push(pendingInsert);
              commits.push(sql);
              pendingInsert = null;
            }
            if (sql === "ROLLBACK") {
              rollbacks.push(sql);
              pendingInsert = null;
            }
            return { rows: [] };
          }
          if (sql.includes("set_config('app.actor_id'")) return { rows: [] };
          if (sql.includes("pg_advisory_xact_lock")) return { rows: [] };
          if (sql.includes("bookpi_validate_actor_chain")) return { rows: [{ valid: chainValid, checked_events: persisted.length }] };
          if (sql.includes("WHERE actor_id=$1 AND meta->>'source_event_id'=$2")) {
            return {
              rows: persisted.filter((row) =>
                row.actor_id === values[0] && row.meta.source_event_id === values[1],
              ),
            };
          }
          if (sql.includes("FROM public.bookpi_events") && sql.includes("ORDER BY sequence DESC")) {
            const rows = persisted
              .filter((row) => row.actor_id === values[0])
              .sort((a, b) => b.sequence - a.sequence);
            return { rows: rows.length > 0 ? [rows[0]] : [] };
          }
          if (sql.includes("INSERT INTO public.bookpi_events")) {
            const [id, type, sequence, prevHash, timestamp, actorId, body, schemaVersion, meta, header, hash, integrity, canonical] = values;
            pendingInsert = {
              id,
              type,
              sequence,
              prev_hash: prevHash,
              timestamp: new Date(timestamp),
              actor_id: actorId,
              payload: JSON.parse(body),
              schema_version: schemaVersion,
              meta: JSON.parse(meta),
              header: JSON.parse(header),
              hash,
              integrity,
              canonical,
            };
            return { rows: [{ id }] };
          }
          if (sql.includes("UPDATE public.msr_v2_bookpi_outbox")) {
            return { rows: ackAllowed ? [{ event_id: values[0] }] : [] };
          }
          throw new Error("Unexpected client query: " + sql);
        },
        release() {},
      };
    },
  };
}

test("dispatch appends a BookPI-compatible canonical event and acknowledges atomically", async () => {
  const pool = fakePool();
  const result = await dispatchBookPiOutboxBatch(pool, { workerId: "worker-a" }, secret);

  assert.equal(result.leased, 1);
  assert.equal(result.dispatched, 1);
  assert.equal(result.failed, 0);
  assert.equal(pool.persisted.length, 1);
  assert.equal(pool.commits.length, 1);
  assert.equal(pool.rollbacks.length, 0);

  const row = pool.persisted[0];
  assert.equal(row.actor_id, "system:msr-f-federation");
  assert.equal(row.meta.source_event_id, event.event_id);
  assert.equal(row.hash, sha256Hex(row.canonical));
  assert.equal(
    row.integrity,
    createHash("sha3-512").update(`${secret}:${row.hash}`, "utf8").digest("hex"),
  );
  assert.equal(row.prev_hash, "0".repeat(64));
  assert.equal(row.sequence, 1);

  const insertIndex = pool.poolCalls.findIndex((call) => call.sql.includes("INSERT INTO public.bookpi_events"));
  const ackIndex = pool.poolCalls.findIndex((call) => call.sql.includes("UPDATE public.msr_v2_bookpi_outbox"));
  const commitIndex = pool.poolCalls.findIndex((call) => call.sql === "COMMIT");
  assert.ok(insertIndex >= 0 && ackIndex > insertIndex && commitIndex > ackIndex);
});

test("retry detects the existing source_event_id and does not append a duplicate", async () => {
  const pool = fakePool();
  const first = await dispatchBookPiOutboxBatch(pool, { workerId: "worker-a" }, secret);
  const replay = await dispatchBookPiOutboxBatch(pool, { workerId: "worker-a" }, secret);

  assert.equal(first.dispatched, 1);
  assert.equal(replay.duplicates, 1);
  assert.equal(pool.persisted.length, 1);
  assert.equal(pool.commits.length, 2);
});

test("an invalid existing BookPI chain rolls back and schedules outbox retry", async () => {
  const pool = fakePool({ chainValid: false });
  const result = await dispatchBookPiOutboxBatch(pool, {
    workerId: "worker-a",
    retryDelaySeconds: 10,
  }, secret);

  assert.equal(result.failed, 1);
  assert.equal(result.items[0].errorCode, "BOOKPI_CHAIN_INTEGRITY_FAILURE");
  assert.equal(pool.persisted.length, 0);
  assert.equal(pool.rollbacks.length, 1);
  assert.ok(pool.poolCalls.some((call) => call.sql.includes("msr_v2_bookpi_outbox_fail")));
});

test("expired lease rolls back BookPI append instead of producing an unacknowledged event", async () => {
  const pool = fakePool({ ackAllowed: false });
  const result = await dispatchBookPiOutboxBatch(pool, { workerId: "worker-a" }, secret);

  assert.equal(result.failed, 1);
  assert.equal(result.items[0].errorCode, "BOOKPI_OUTBOX_LEASE_LOST");
  assert.equal(pool.persisted.length, 0);
  assert.equal(pool.rollbacks.length, 1);
});

test("BookPI sink enforces a separate integrity secret and remains aligned with the service protocol", async () => {
  await assert.rejects(
    dispatchBookPiOutboxBatch(fakePool(), { workerId: "worker-a" }, "short"),
    (error) => error.code === "BOOKPI_INTEGRITY_SECRET_NOT_CONFIGURED",
  );

  const serviceCrypto = await readFile(new URL("../services/isabella/src/bookpi/crypto.ts", import.meta.url), "utf8");
  const serviceSecrets = await readFile(new URL("../services/isabella/src/security/secrets.ts", import.meta.url), "utf8");
  const route = await readFile(new URL("../app/api/v2/msr/federation/bookpi/outbox/[action]/route.ts", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/0040_bookpi_actor_scoped_ledger.sql", import.meta.url), "utf8");
  const actorValidationMigration = await readFile(new URL("../migrations/0041_bookpi_actor_scoped_chain_validation.sql", import.meta.url), "utf8");
  const outboxRecoveryMigration = await readFile(new URL("../migrations/0042_msr_f_bookpi_outbox_crash_recovery.sql", import.meta.url), "utf8");
  const canonicalChainMigration = await readFile(new URL("../migrations/0043_bookpi_actor_chain_sequence_canonical_validation.sql", import.meta.url), "utf8");

  assert.match(serviceCrypto, /SHA3-512\(secret \|\| eventHash\)/u);
  assert.match(serviceCrypto, /eventCore/u);
  assert.match(serviceSecrets, /BOOKPI_INTEGRITY_SECRET/u);
  assert.match(route, /dispatchBookPiOutboxBatch/u);
  assert.match(route, /TAMV_BOOKPI_OUTBOX_TOKEN/u);
  assert.match(migration, /bookpi_events_actor_sequence/u);
  assert.match(migration, /bookpi_events_source_event_id/u);
  assert.match(migration, /FORCE ROW LEVEL SECURITY/u);
  assert.match(actorValidationMigration, /bookpi_validate_actor_chain/u);
  assert.match(actorValidationMigration, /current_setting\('app\.actor_id', true\)/u);
  assert.match(actorValidationMigration, /WHERE actor_id = expected_actor_id/u);
  assert.match(outboxRecoveryMigration, /attempts >= 12/u);
  assert.match(outboxRecoveryMigration, /status = 'dead_letter'/u);
  assert.match(outboxRecoveryMigration, /msr_v2_bookpi_outbox_lease_tuple_check/u);
  assert.match(outboxRecoveryMigration, /attempts < 12/u);
  assert.match(canonicalChainMigration, /prior_sequence bigint := 0/u);
  assert.match(canonicalChainMigration, /prior_sequence \+ 1/u);
  assert.match(canonicalChainMigration, /canonical_document->>'actorId'/u);
  assert.match(canonicalChainMigration, /canonical_document->'payload'/u);
  assert.match(canonicalChainMigration, /canonical_document->'meta'/u);
});
