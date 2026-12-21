import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { buildNode, verifyChain, JsonlEvidenceGraphStore } from "../lib/evidence/graph.ts";

const sample = {
  kind: "code_change",
  ref: "commit:abc1234",
  title: "Add rate limit to API",
  status: "verified",
  actor: "agent",
  metadata: { pr: 1 },
};

test("evidence graph: buildNode is deterministic for same input", () => {
  const a = buildNode(sample, "GENESIS", "2026-12-21T00:00:00.000Z");
  const b = buildNode(sample, "GENESIS", "2026-12-21T00:00:00.000Z");
  assert.equal(a.hash, b.hash);
  assert.equal(a.id, b.id);
  assert.equal(a.prevHash, "GENESIS");
});

test("evidence graph: chain verifies and detects tamper", () => {
  const a = buildNode({ ...sample, kind: "decision", ref: "bpi:001", title: "Decision" }, "GENESIS", "2026-12-21T00:00:00.000Z");
  const b = buildNode({ ...sample, kind: "test", ref: "test:1", title: "Test" }, a.hash, "2026-12-21T00:01:00.000Z");
  const ok = verifyChain([a, b]);
  assert.equal(ok.ok, true);
  assert.equal(ok.count, 2);

  const tampered = { ...b, title: "tampered" };
  const bad = verifyChain([a, tampered]);
  assert.equal(bad.ok, false);
});

test("evidence graph: JSONL store appends and verifies", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "bpi-"));
  const store = new JsonlEvidenceGraphStore(path.join(dir, "evidence.jsonl"));
  const a = store.append({ kind: "decision", ref: "BPI-2026-0001", title: "Adopt rate limit", status: "verified" }, "2026-12-21T00:00:00.000Z");
  const b = store.append({ kind: "code_change", ref: "commit:55be0510", title: "Rate limit batch", status: "verified" }, "2026-12-21T00:01:00.000Z");
  assert.notEqual(a.hash, b.hash);
  assert.equal(b.prevHash, a.hash);
  const v = store.verify();
  assert.equal(v.ok, true);
  assert.equal(v.count, 2);
});

test("evidence graph: invalid input fails closed", () => {
  assert.throws(() => buildNode({ ...sample, kind: "nope" }, "GENESIS", "2026-12-21T00:00:00.000Z"));
  assert.throws(() => buildNode({ ...sample, ref: "x" }, "GENESIS", "2026-12-21T00:00:00.000Z"));
});
