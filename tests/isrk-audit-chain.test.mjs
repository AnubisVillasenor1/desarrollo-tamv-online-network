import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { appendIsrkAudit, verifyIsrkAuditChain } from "../lib/isabella/isrk.ts";

function hashEntry(entry) {
  return createHash("sha256").update(JSON.stringify({
    seq: entry.seq,
    ts: entry.ts,
    prevHash: entry.prevHash,
    runtimeId: entry.runtimeId,
    state: entry.state,
    action: entry.action,
    decision: entry.decision,
    reason: entry.reason,
  })).digest("hex");
}

function chain(count = 2) {
  const entries = [];
  let prevHash = "GENESIS";
  for (let seq = 1; seq <= count; seq += 1) {
    const entry = {
      seq,
      ts: new Date(Date.UTC(2026, 11, 23, 0, 0, seq)).toISOString(),
      prevHash,
      runtimeId: "isrk-test",
      state: "DEGRADED",
      action: "health.read",
      decision: "DENY",
      reason: "missing_secret",
    };
    entry.hash = hashEntry(entry);
    entries.push(entry);
    prevHash = entry.hash;
  }
  return entries;
}

test("ISRK audit verifier accepts a valid sequential hash chain", () => {
  const entries = chain();
  assert.deepEqual(verifyIsrkAuditChain(entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n"), {
    ok: true,
    seq: 2,
    hash: entries[1].hash,
  });
});

test("ISRK audit verifier rejects a tampered entry", () => {
  const entries = chain();
  entries[0].reason = "modified-after-write";
  const result = verifyIsrkAuditChain(entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.line, 1);
    assert.equal(result.reason, "entry_hash_mismatch");
  }
});

test("ISRK audit verifier rejects a broken previous-hash link", () => {
  const entries = chain();
  entries[1].prevHash = "0".repeat(64);
  entries[1].hash = hashEntry(entries[1]);
  const result = verifyIsrkAuditChain(entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.line, 2);
    assert.equal(result.reason, "previous_hash_mismatch");
  }
});

test("ISRK audit verifier rejects malformed JSON and sequence gaps", () => {
  assert.deepEqual(verifyIsrkAuditChain("{broken-json}\n"), {
    ok: false,
    line: 1,
    reason: "invalid_json",
  });
  const entries = chain();
  entries[1].seq = 3;
  entries[1].hash = hashEntry(entries[1]);
  const result = verifyIsrkAuditChain(entries.map((entry) => JSON.stringify(entry)).join("\n") + "\n");
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.line, 2);
    assert.equal(result.reason, "sequence_mismatch");
  }
});

test("ISRK append fails closed instead of resetting a corrupted ledger to GENESIS", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "tamv-isrk-audit-"));
  const previousDir = process.env.ISRK_DATA_DIR;
  try {
    process.env.ISRK_DATA_DIR = directory;
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "audit.jsonl"), '{"seq":99,"hash":"tampered"}\\n', "utf8");
    await assert.rejects(
      appendIsrkAudit({
        runtimeId: "isrk-test",
        state: "DEGRADED",
        action: "health.read",
        decision: "DENY",
        reason: "test",
      }),
      /ISRK audit chain integrity failure/,
    );
  } finally {
    if (previousDir === undefined) delete process.env.ISRK_DATA_DIR;
    else process.env.ISRK_DATA_DIR = previousDir;
    await rm(directory, { recursive: true, force: true });
  }
});
