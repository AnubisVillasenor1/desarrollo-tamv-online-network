import test from "node:test";
import assert from "node:assert/strict";
import { inspectProductionConfig } from "../lib/ops/production-config.ts";

const validVapid = {
  TAMV_VAPID_PUBLIC_KEY: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString("base64url"),
  TAMV_VAPID_PRIVATE_KEY: Buffer.alloc(32, 2).toString("base64url"),
  TAMV_VAPID_SUBJECT: "mailto:security@tamv.online",
};

test("production preflight blocks when TOIP seed is missing", () => {
  const report = inspectProductionConfig(validVapid);
  assert.equal(report.ready, false);
  assert.equal(report.checks.find((check) => check.name === "TOIP_LOG_SEED_B64")?.ready, false);
});

test("production preflight accepts canonical base64 encoding of exactly 32 seed bytes", () => {
  const report = inspectProductionConfig({
    ...validVapid,
    TOIP_LOG_SEED_B64: Buffer.alloc(32, 7).toString("base64"),
  });
  assert.equal(report.ready, true);
  assert.ok(report.checks.every((check) => check.ready));
});

test("production preflight rejects malformed or wrong-length TOIP seeds", () => {
  for (const seed of ["not-base64", Buffer.alloc(31, 7).toString("base64"), Buffer.alloc(33, 7).toString("base64")]) {
    const report = inspectProductionConfig({ ...validVapid, TOIP_LOG_SEED_B64: seed });
    assert.equal(report.ready, false, `seed should be rejected: ${seed}`);
  }
});

test("production preflight blocks malformed VAPID values without exposing values", () => {
  const secret = "DO_NOT_PRINT_THIS_VALUE";
  const report = inspectProductionConfig({
    TOIP_LOG_SEED_B64: Buffer.alloc(32, 7).toString("base64"),
    TAMV_VAPID_PUBLIC_KEY: secret,
    TAMV_VAPID_PRIVATE_KEY: secret,
    TAMV_VAPID_SUBJECT: "not-a-subject",
  });
  assert.equal(report.ready, false);
  assert.ok(!JSON.stringify(report).includes(secret));
});
