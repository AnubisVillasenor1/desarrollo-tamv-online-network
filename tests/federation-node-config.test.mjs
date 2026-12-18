import test from "node:test";
import assert from "node:assert/strict";
import { boundedIntegerEnv } from "../services/federation-node/src/config.mjs";

test("boundedIntegerEnv uses fallback when configuration is absent", () => {
  delete process.env.TAMV_TEST_CONFIG_INT;
  assert.equal(boundedIntegerEnv("TAMV_TEST_CONFIG_INT", 4000, 1000, 30000), 4000);
});

test("boundedIntegerEnv clamps valid integers to the allowed range", () => {
  process.env.TAMV_TEST_CONFIG_INT = "999999";
  assert.equal(boundedIntegerEnv("TAMV_TEST_CONFIG_INT", 4000, 1000, 30000), 30000);
  process.env.TAMV_TEST_CONFIG_INT = "10";
  assert.equal(boundedIntegerEnv("TAMV_TEST_CONFIG_INT", 4000, 1000, 30000), 1000);
});

test("boundedIntegerEnv rejects malformed and unsafe integer values", () => {
  for (const value of ["NaN", "1.5", "1e3", "Infinity", "9007199254740992"]) {
    process.env.TAMV_TEST_CONFIG_INT = value;
    assert.throws(
      () => boundedIntegerEnv("TAMV_TEST_CONFIG_INT", 4000, 1000, 30000),
      /CONFIG_INTEGER_INVALID_TAMV_TEST_CONFIG_INT/,
    );
  }
  delete process.env.TAMV_TEST_CONFIG_INT;
});
