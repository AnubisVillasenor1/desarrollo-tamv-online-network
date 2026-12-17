import test from "node:test";
import assert from "node:assert/strict";
import {
  createCitemeshInternalSignature,
  verifyCitemeshInternalSignature,
  signCitemeshJoinToken,
  verifyCitemeshJoinToken,
} from "../src/security.mjs";

const SECRET = "test-only-secret-that-is-at-least-32-bytes-long";
const NOW = 1_797_580_000_000;
const ROOM_ID = "c7b6afaa-fc9c-4d28-9a5a-7a12f63a63c1";

function internalInput(overrides = {}) {
  return {
    secret: SECRET,
    method: "POST",
    pathname: "/internal/v1/rooms/" + ROOM_ID + "/pipes/ensure",
    timestamp: String(NOW),
    nonce: "0c5f0d55-4934-41d1-83e9-45ad5e4ec931",
    nodeId: "citemesh-us-east-1",
    rawBody: JSON.stringify({ roomId: ROOM_ID }),
    nowMs: NOW,
    ...overrides,
  };
}

function claims(overrides = {}) {
  return {
    iss: "tamv-citemesh",
    aud: "citemesh-sfu",
    sub: "tamv-user-123",
    roomId: ROOM_ID,
    role: "participant",
    jti: "8f678b1d-e89d-44ad-9976-2e32fab081e0",
    iat: 1_797_580_000,
    exp: 1_797_583_600,
    ...overrides,
  };
}

test("HMAC authentication binds the exact method, path, timestamp, nonce, node and body", () => {
  const input = internalInput();
  const signature = createCitemeshInternalSignature(input);
  assert.equal(verifyCitemeshInternalSignature({ ...input, signature }), true);

  assert.throws(() => verifyCitemeshInternalSignature({
    ...input,
    pathname: "/internal/v1/rooms/" + ROOM_ID + "/pipes/connect",
    signature,
  }), /INTERNAL_SIGNATURE_INVALID/);

  assert.throws(() => verifyCitemeshInternalSignature({
    ...input,
    rawBody: JSON.stringify({ roomId: ROOM_ID, altered: true }),
    signature,
  }), /INTERNAL_SIGNATURE_INVALID/);

  assert.throws(() => verifyCitemeshInternalSignature({
    ...input,
    nodeId: "citemesh-eu-west-1",
    signature,
  }), /INTERNAL_SIGNATURE_INVALID/);
});

test("internal signatures expire outside the maximum clock-skew window", () => {
  const input = internalInput({ timestamp: String(NOW - 120_000), nowMs: NOW });
  const signature = createCitemeshInternalSignature(input);
  assert.throws(() => verifyCitemeshInternalSignature({ ...input, signature, maxClockSkewMs: 60_000 }), /INTERNAL_CLOCK_SKEW/);
});

test("room tokens round-trip while preserving the room and role claims", () => {
  const token = signCitemeshJoinToken(claims(), SECRET);
  const decoded = verifyCitemeshJoinToken(token, { secret: SECRET, nowSeconds: 1_797_580_100 });
  assert.equal(decoded.roomId, ROOM_ID);
  assert.equal(decoded.role, "participant");
  assert.equal(decoded.sub, "tamv-user-123");
});

test("a modified or wrong-secret room token is rejected", () => {
  const token = signCitemeshJoinToken(claims(), SECRET);
  const parts = token.split(".");
  parts[1] = Buffer.from(JSON.stringify(claims({ roomId: "d7b6afaa-fc9c-4d28-9a5a-7a12f63a63c1" }))).toString("base64url");
  assert.throws(() => verifyCitemeshJoinToken(parts.join("."), { secret: SECRET, nowSeconds: 1_797_580_100 }), /JOIN_TOKEN_SIGNATURE_INVALID/);
  assert.throws(() => verifyCitemeshJoinToken(token, { secret: "wrong-secret-but-long-enough-to-be-invalid-and-long", nowSeconds: 1_797_580_100 }), /JOIN_TOKEN_SIGNATURE_INVALID/);
});

test("room token expiry, role, issuer and maximum TTL are checked fail-closed", () => {
  assert.throws(() => verifyCitemeshJoinToken(signCitemeshJoinToken(claims({ exp: 1_797_580_050 }), SECRET), {
    secret: SECRET, nowSeconds: 1_797_580_100,
  }), /JOIN_TOKEN_EXPIRED/);
  assert.throws(() => verifyCitemeshJoinToken(signCitemeshJoinToken(claims({ role: "admin" }), SECRET), {
    secret: SECRET, nowSeconds: 1_797_580_100,
  }), /JOIN_TOKEN_ROLE_INVALID/);
  assert.throws(() => verifyCitemeshJoinToken(signCitemeshJoinToken(claims({ iss: "other-service" }), SECRET), {
    secret: SECRET, nowSeconds: 1_797_580_100,
  }), /JOIN_TOKEN_AUDIENCE_INVALID/);
  assert.throws(() => verifyCitemeshJoinToken(signCitemeshJoinToken(claims({ exp: 1_797_600_000 }), SECRET), {
    secret: SECRET, nowSeconds: 1_797_580_100,
  }), /JOIN_TOKEN_EXPIRED_OR_INVALID/);
});
