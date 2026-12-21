import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { createHypercore, verifyLedger } from "../lib/hypercore/core.ts";

const key = "very-long-local-test-token-123456789";

function setup() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "hc-"));
  const file = path.join(dir, "audit.jsonl");
  return { file, core: createHypercore({ apiKey: key, ledgerFile: file }) };
}

test("hypercore: authorization precedes all operations", async () => {
  const { core } = setup();
  await assert.rejects(() => core.run({ text: "hello" }, "Bearer wrong"), { code: "AUTH_REQUIRED" });
  assert.equal(core.metrics().requests, 0);
});

test("hypercore: cache never skips schema and scoped check", async () => {
  const { core } = setup();
  await core.run({ text: "hello" }, `Bearer ${key}`);
  await assert.rejects(() => core.run({ text: "hello", tenant: "other" }, `Bearer ${key}`), { code: "INVALID_REQUEST" });
  const res = await core.run({ text: "hello" }, `Bearer ${key}`);
  assert.equal(res.cacheHit, true);
});

test("hypercore: audit chain is on disk and corrupt ledger is detected", async () => {
  const { core, file } = setup();
  await core.run({ text: "Hola mundo." }, `Bearer ${key}`);
  assert.equal(verifyLedger(file).count, 1);
  writeFileSync(file, readFileSync(file, "utf8").replace("text.analyze", "text.mutated"));
  assert.throws(() => verifyLedger(file), /AUDIT_LEDGER_CORRUPT/);
});

test("hypercore: independent policy version makes different cache and record", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "hc-"));
  const file = path.join(dir, "audit.jsonl");
  const coreV1 = createHypercore({ apiKey: key, ledgerFile: file, policyVersion: "policy-v1" });
  const x = await coreV1.run({ text: "A" }, `Bearer ${key}`);
  const y = await coreV1.run({ text: "A" }, `Bearer ${key}`);
  // New instance with different policy version reads existing ledger and appends independently.
  const coreV2 = createHypercore({ apiKey: key, ledgerFile: file, policyVersion: "policy-v2" });
  const z = await coreV2.run({ text: "A" }, `Bearer ${key}`);
  assert.equal(x.cacheHit, false);
  assert.equal(y.cacheHit, true);
  assert.equal(z.cacheHit, false);
  assert.equal(verifyLedger(file).count, 3);
});

test("hypercore: invalid inputs fail closed", async () => {
  const { core } = setup();
  for (const value of ["", 12, null]) {
    await assert.rejects(() => core.run({ text: value }, `Bearer ${key}`), { code: "INVALID_REQUEST" });
  }
});

test("hypercore: verdict is mechanical recomputation only", async () => {
  const { core } = setup();
  const res = await core.run({ text: "TAMV soberano" }, `Bearer ${key}`);
  assert.equal(res.verdict, "MECHANICALLY_VERIFIED");
  assert.equal(res.mode, "LOCAL_DETERMINISTIC");
  assert.equal(res.result.kind, "deterministic-text-statistics");
  assert.ok(res.result.sha256.length === 64);
});
