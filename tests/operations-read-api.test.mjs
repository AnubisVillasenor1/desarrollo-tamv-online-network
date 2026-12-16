import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  mapOperationRecord,
  readOperationById,
  readOperationByIdempotencyKey,
} from "../lib/governance/operation-read.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");
const digest = (letter) => letter.repeat(64);

const operationRow = (overrides = {}) => ({
  operation_id: "op-demo-001",
  tenant_id: "tenant-demo",
  operation_name: "governance.record",
  state: "COMMITTED",
  version: 3,
  request_digest: digest("a"),
  result_digest: digest("b"),
  created_at: "2026-11-30T12:00:00.000Z",
  updated_at: "2026-11-30T12:00:02.000Z",
  committed_at: "2026-11-30T12:00:02.000Z",
  ...overrides,
});

const eventRows = () => [
  {
    operation_version: 1,
    event_type: "CREATED",
    from_state: null,
    to_state: "PENDING",
    request_digest: digest("a"),
    result_digest: null,
    previous_event_hash: null,
    event_hash: digest("c"),
    observed_at: "2026-11-30T12:00:00.000Z",
  },
  {
    operation_version: 2,
    event_type: "STARTED",
    from_state: "PENDING",
    to_state: "IN_PROGRESS",
    request_digest: digest("a"),
    result_digest: null,
    previous_event_hash: digest("c"),
    event_hash: digest("d"),
    observed_at: "2026-11-30T12:00:00.500Z",
  },
  {
    operation_version: 3,
    event_type: "COMMITTED",
    from_state: "IN_PROGRESS",
    to_state: "COMMITTED",
    request_digest: digest("a"),
    result_digest: digest("b"),
    previous_event_hash: digest("d"),
    event_hash: digest("e"),
    observed_at: "2026-11-30T12:00:02.000Z",
  },
];

function fakeClient(operation = operationRow(), events = eventRows()) {
  return {
    calls: [],
    async query(text, values) {
      this.calls.push({ text, values });
      if (text.includes("governance_operations")) return { rows: operation ? [operation] : [] };
      return { rows: events };
    },
  };
}

test("maps a committed operation and its append-only event chain", () => {
  const record = mapOperationRecord(operationRow(), eventRows());
  assert.equal(record.schemaVersion, "tamv-operation-read/v1");
  assert.equal(record.operationId, "op-demo-001");
  assert.equal(record.state, "COMMITTED");
  assert.equal(record.resultDigest, digest("b"));
  assert.equal(record.events.length, 3);
  assert.equal(record.events[2].eventType, "COMMITTED");
  assert.equal(record.events[2].previousEventHash, digest("d"));
  assert.deepEqual(record.events.map((event) => event.observedAt), [
    "2026-11-30T12:00:00.000Z",
    "2026-11-30T12:00:00.500Z",
    "2026-11-30T12:00:02.000Z",
  ]);
});

test("rejects a hash-linked event sequence whose timestamps move backwards", () => {
  const events = eventRows();
  events[2].observed_at = "2026-11-30T12:00:00.250Z";
  assert.throws(() => mapOperationRecord(operationRow(), events), /event timestamps are not chronological/u);
});

test("readOperationById uses parameterized SQL and returns null for an unknown operation", async () => {
  const client = fakeClient();
  const record = await readOperationById(client, "op-demo-001");
  assert.equal(record.operationId, "op-demo-001");
  assert.deepEqual(client.calls[0].values, ["op-demo-001"]);
  assert.match(client.calls[0].text, /WHERE operation_id = \$1/u);
  assert.deepEqual(await readOperationById(fakeClient(null), "op-missing"), null);
});

test("readOperationByIdempotencyKey scopes the lookup by tenant, operation and key", async () => {
  const client = fakeClient();
  const record = await readOperationByIdempotencyKey(client, {
    tenantId: "tenant-demo",
    operationName: "governance.record",
    idempotencyKey: "idem-r1-001",
  });
  assert.equal(record.operationId, "op-demo-001");
  assert.deepEqual(client.calls[0].values, ["tenant-demo", "governance.record", "idem-r1-001"]);
  assert.match(client.calls[0].text, /tenant_id = \$1 AND operation_name = \$2 AND idempotency_key = \$3/u);
});

test("corrupt ledger records fail closed instead of being returned", async () => {
  assert.throws(() => mapOperationRecord(operationRow({ result_digest: null }), eventRows()), /result digest does not match state/u);
  assert.throws(() => mapOperationRecord(operationRow({ state: "RECONCILING", result_digest: digest("b"), committed_at: null }), eventRows()), /result digest does not match state/u);
  assert.throws(() => mapOperationRecord(operationRow({ state: "RECONCILING", result_digest: null, committed_at: null }), eventRows()), /latest event does not match operation/u);
  assert.throws(() => mapOperationRecord(operationRow({ request_digest: "not-a-digest" }), eventRows()), /invalid request_digest/u);
  await assert.rejects(readOperationById(fakeClient(), "../etc/passwd"), /invalid operation_id/u);
});

test("the operation read routes are internal, fail-closed and never cached", () => {
  const byId = read("app/api/v1/governance/operations/[id]/route.ts");
  const byKey = read("app/api/v1/governance/operations/by-idempotency-key/[key]/route.ts");
  const helper = read("lib/governance/operation-read-http.ts");
  assert.match(byId, /respondWithOperation/u);
  assert.match(byKey, /readOperationByIdempotencyKey/u);
  assert.match(byKey, /tenantId/u);
  assert.match(byKey, /operationName/u);
  assert.match(helper, /authorizeEvolutionApi/u);
  assert.match(helper, /TAMV_EVOLUTION_API_TOKEN/u);
  assert.match(helper, /503/u);
  assert.match(helper, /withPooledClientWithinBudget/u);
  assert.match(read("lib/http.ts"), /Cache-Control": "no-store"/u);
});
