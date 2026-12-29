import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const route = await readFile(new URL("../app/api/v1/isabella/byte-runtime/route.ts", import.meta.url), "utf8");
const launcher = await readFile(new URL("../services/isabella/scripts/start-byte-runtime.mjs", import.meta.url), "utf8");
const runtime = await readFile(new URL("../services/isabella/src/inference/byte-level-runtime.ts", import.meta.url), "utf8");

test("byte inference uses CROWN evidence and fails closed without a manifest pin", () => {
  assert.match(route, /evaluateCrown\(/);
  assert.match(route, /CROWN_POLICY_DECISION/);
  assert.match(route, /BYTE_MANIFEST_PIN_REQUIRED/);
  assert.match(route, /BYTE_MANIFEST_PIN_MISMATCH/);
  assert.match(route, /BYTE_RUNTIME_MUST_BE_LOOPBACK/);
  assert.match(route, /remoteInferenceAllowed: false/);
  assert.doesNotMatch(route, /allowed:\s*true/);
});

test("remote model code is disabled unless the exact manifest digest is acknowledged", () => {
  assert.match(launcher, /ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE === 'true'/);
  assert.match(launcher, /ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE_ACK !== manifest\.manifestSha256/);
  assert.match(launcher, /BYTE_REMOTE_CODE_ACK_REQUIRED/);
  assert.match(runtime, /BYTE_MODEL_FILE_SET_MISMATCH/);
  assert.match(runtime, /BYTE_MODEL_TREE_MUTABLE/);
  assert.match(runtime, /BYTE_MODEL_FILE_CHANGED_DURING_READ/);
});
