import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";

import { sealPayload, unsealPayload, sha256Hex } from "../lib/security/sealed-payload.ts";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const privPem = privateKey.export({ format: "pem", type: "pkcs8" }).toString();
const pubPem = publicKey.export({ format: "pem", type: "spki" }).toString();
const SECRET = "test-secret-at-least-32-characters-long-0001";

test("sealed payload: encrypts and unseals with integrity check", () => {
  const payload = { kind: "evidence", ref: "abc123", n: 7 };
  const sealed = sealPayload(payload, { encryptionSecret: SECRET, sealedAt: "2026-12-21T00:00:00.000Z" });
  assert.equal(sealed.alg, "aes-256-gcm+sha256+ed25519:v1");
  assert.equal(sealed.digest, sha256Hex(payload));
  assert.equal(sealed.signature, null);
  assert.notEqual(sealed.ciphertext, "");
  const out = unsealPayload(sealed, { encryptionSecret: SECRET });
  assert.equal(out.ok, true);
  assert.deepEqual(out.payload, payload);
  assert.equal(out.digestOk, true);
  assert.equal(out.signatureOk, "skipped");
});

test("sealed payload: hybrid sign+encrypt verifies with public key", () => {
  const payload = { action: "governance-decision", id: "BPI-1" };
  const sealed = sealPayload(payload, { encryptionSecret: SECRET, privateKeyPem: privPem, keyId: "k1", sealedAt: "2026-12-21T00:00:00.000Z" });
  assert.ok(sealed.signature);
  const out = unsealPayload(sealed, { encryptionSecret: SECRET, publicKeyPem: pubPem });
  assert.equal(out.ok, true);
  assert.deepEqual(out.payload, payload);
  assert.equal(out.signatureOk, true);
});

test("sealed payload: wrong secret fails closed", () => {
  const sealed = sealPayload({ a: 1 }, { encryptionSecret: SECRET, sealedAt: "2026-12-21T00:00:00.000Z" });
  const out = unsealPayload(sealed, { encryptionSecret: "wrong-secret-at-least-32-characters-long-000" });
  assert.equal(out.ok, false);
});

test("sealed payload: tampered ciphertext fails closed", () => {
  const sealed = sealPayload({ a: 1 }, { encryptionSecret: SECRET, privateKeyPem: privPem, sealedAt: "2026-12-21T00:00:00.000Z" });
  const tampered = { ...sealed, ciphertext: sealed.ciphertext.slice(1) + "A" };
  const out = unsealPayload(tampered, { encryptionSecret: SECRET, publicKeyPem: pubPem });
  assert.equal(out.ok, false);
});

test("sealed payload: wrong public key fails signature", () => {
  const other = generateKeyPairSync("ed25519");
  const otherPub = other.publicKey.export({ format: "pem", type: "spki" }).toString();
  const sealed = sealPayload({ a: 1 }, { encryptionSecret: SECRET, privateKeyPem: privPem, sealedAt: "2026-12-21T00:00:00.000Z" });
  const out = unsealPayload(sealed, { encryptionSecret: SECRET, publicKeyPem: otherPub });
  assert.equal(out.ok, false);
  assert.equal(out.reason, "SIGNATURE_INVALID");
});

test("sealed payload: weak secret is rejected", () => {
  assert.throws(() => sealPayload({ a: 1 }, { encryptionSecret: "short" }));
});
