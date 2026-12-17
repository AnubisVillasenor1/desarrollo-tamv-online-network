import test from "node:test";
import assert from "node:assert/strict";
import {
  configFromEnv,
  parsePositiveInt,
  signPayload,
  validateSinkUrl,
  verifyPayloadSignature,
} from "../scripts/msr-outbox-dispatch.mjs";

test("outbox batch configuration accepts bounded positive integers", () => {
  assert.equal(parsePositiveInt("25", 1, 100), 25);
  assert.equal(parsePositiveInt(undefined, 7, 100), 7);
  assert.throws(() => parsePositiveInt("0", 1, 100), /positive integer/u);
  assert.throws(() => parsePositiveInt("101", 1, 100), /limit/u);
  assert.throws(() => parsePositiveInt("1.5", 1, 100), /positive integer/u);
});

test("sink URL fails closed for HTTP, credentials, malformed URLs and fragments", () => {
  assert.equal(validateSinkUrl("https://events.example.org/hooks/msr"), "https://events.example.org/hooks/msr");
  for (const value of [
    "http://events.example.org/hooks",
    "https://user:password@events.example.org/hooks",
    "https://events.example.org/hooks#secret",
    "not-a-url",
  ]) assert.throws(() => validateSinkUrl(value));
});

test("HMAC signature verifies exact body and timestamp and rejects tampering", () => {
  const secret = "this-is-a-test-secret-with-at-least-32-bytes";
  const timestamp = "1797500000";
  const body = '{"eventId":"42","eventType":"MSR_RECEIPT_ISSUED"}';
  const signature = signPayload(secret, timestamp, body);
  assert.equal(verifyPayloadSignature(secret, timestamp, body, signature), true);
  assert.equal(verifyPayloadSignature(secret, timestamp, \`\${body} \`, signature), false);
  assert.equal(verifyPayloadSignature(secret, "1797500001", body, signature), false);
  assert.equal(verifyPayloadSignature(secret, timestamp, body, "bad"), false);
});

test("worker configuration requires DB, HTTPS sink and a sufficiently long HMAC secret", () => {
  const valid = {
    DATABASE_URL: "postgres://tamv:example@localhost:5432/tamv",
    MSR_OUTBOX_SINK_URL: "https://events.example.org/msr",
    MSR_OUTBOX_HMAC_SECRET: "01234567890123456789012345678901",
  };
  assert.equal(configFromEnv(valid).batchSize, 25);
  assert.throws(() => configFromEnv({ ...valid, DATABASE_URL: "" }), /DATABASE_URL/u);
  assert.throws(() => configFromEnv({ ...valid, MSR_OUTBOX_HMAC_SECRET: "short" }), /32 UTF-8 bytes/u);
  assert.throws(() => configFromEnv({ ...valid, MSR_OUTBOX_SINK_URL: "http://events.example.org" }), /HTTPS/u);
});
