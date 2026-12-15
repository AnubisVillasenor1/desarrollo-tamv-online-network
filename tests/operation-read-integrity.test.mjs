import assert from "node:assert/strict";
import test from "node:test";
import { mapOperationRecord } from "../lib/governance/operation-read.ts";

const requestDigest = "a".repeat(64);
const resultDigest = "b".repeat(64);
const hashes = ["1".repeat(64), "2".repeat(64), "3".repeat(64)];
const timestamps = [
  "2026-12-15T12:00:00.000Z",
  "2026-12-15T12:00:01.000Z",
  "2026-12-15T12:00:02.000Z",
];

const operation = () => ({
  operation_id: "op-demo-001",
  tenant_id: "tenant-demo",
  operation_name: "governance.record",
  state: "COMMITTED",
  version: 3,
  request_digest: requestDigest,
  result_digest: resultDigest,
  committed_at: timestamps[2],
  created_at: timestamps[0],
  updated_at: timestamps[2],
});

const events = () => [
  {
    operation_version: 1,
    event_type: "CREATED",
    from_state: null,
    to_state: "PENDING",
    request_digest: requestDigest,
    result_digest: null,
    previous_event_hash: null,
    event_hash: hashes[0],
    observed_at: timestamps[0],
  },
  {
    operation_version: 2,
    event_type: "STARTED",
    from_state: "PENDING",
    to_state: "IN_PROGRESS",
    request_digest: requestDigest,
    result_digest: null,
    previous_event_hash: hashes[0],
    event_hash: hashes[1],
    observed_at: timestamps[1],
  },
  {
    operation_version: 3,
    event_type: "COMMITTED",
    from_state: "IN_PROGRESS",
    to_state: "COMMITTED",
    request_digest: requestDigest,
    result_digest: resultDigest,
    previous_event_hash: hashes[1],
    event_hash: hashes[2],
    observed_at: timestamps[2],
  },
];

test("operation reader accepts a complete, linked event sequence", () => {
  const record = mapOperationRecord(operation(), events());
  assert.equal(record.state, "COMMITTED");
  assert.equal(record.version, 3);
  assert.equal(record.events.length, 3);
  assert.equal(record.events[2].resultDigest, resultDigest);
});

test("operation reader rejects a broken predecessor hash", () => {
  const ledger = events();
  ledger[2].previous_event_hash = "f".repeat(64);
  assert.throws(() => mapOperationRecord(operation(), ledger), /hash chain or state predecessor is broken/u);
});

test("operation reader rejects missing or duplicate event versions", () => {
  const ledger = events();
  ledger.splice(1, 1);
  assert.throws(() => mapOperationRecord(operation(), ledger), /event count does not match version/u);
});

test("operation reader rejects an event whose request digest differs from the operation", () => {
  const ledger = events();
  ledger[1].request_digest = "c".repeat(64);
  assert.throws(() => mapOperationRecord(operation(), ledger), /event request digest does not match operation/u);
});

test("operation reader rejects an invalid transition even if the hashes are linked", () => {
  const ledger = events();
  ledger[2].from_state = "PENDING";
  assert.throws(() => mapOperationRecord(operation(), ledger), /invalid operation transition/u);
});

test("operation reader rejects a final event whose result digest differs from the operation", () => {
  const ledger = events();
  ledger[2].result_digest = "c".repeat(64);
  assert.throws(() => mapOperationRecord(operation(), ledger), /latest event does not match operation/u);
});
