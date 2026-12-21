import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";

import { createIntegrityEnvelope, verifyIntegrityEnvelope, sha256Hex } from "../lib/security/integrity-envelope.ts";
import { buildNode, sealNode, verifyChain } from "../lib/evidence/graph.ts";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const privPem = privateKey.export({ format: "pem", type: "pkcs8" }).toString();
const pubPem = publicKey.export({ format: "pem", type: "spki" }).toString();

test("integrity envelope: sha256 digest verifies without signature", () => {
  const payload = { a: 1, b: "x" };
  const env = createIntegrityEnvelope(payload, { signedAt: "2026-12-21T00:00:00.000Z" });
  assert.equal(env.alg, "sha256+ed25519:v1");
  assert.equal(env.digest, sha256Hex(payload));
  assert.equal(env.signature, null);
  const r = verifyIntegrityEnvelope(payload, env);
  assert.equal(r.ok, true);
  assert.equal(r.digestOk, true);
  assert.equal(r.signatureOk, "skipped");
});

test("integrity envelope: hybrid sha256+ed25519 verifies with public key", () => {
  const payload = { event: "deploy", ref: "abc123" };
  const env = createIntegrityEnvelope(payload, { privateKeyPem: privPem, keyId: "k1", signedAt: "2026-12-21T00:00:00.000Z" });
  assert.ok(env.signature);
  const ok = verifyIntegrityEnvelope(payload, env, { publicKeyPem: pubPem });
  assert.deepEqual(ok, { ok: true, digestOk: true, signatureOk: true });
});

test("integrity envelope: tampered payload fails digest", () => {
  const env = createIntegrityEnvelope({ a: 1 }, { privateKeyPem: privPem, signedAt: "2026-12-21T00:00:00.000Z" });
  const bad = verifyIntegrityEnvelope({ a: 2 }, env, { publicKeyPem: pubPem });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, "DIGEST_MISMATCH");
});

test("integrity envelope: wrong public key fails signature", () => {
  const other = generateKeyPairSync("ed25519");
  const otherPub = other.publicKey.export({ format: "pem", type: "spki" }).toString();
  const env = createIntegrityEnvelope({ a: 1 }, { privateKeyPem: privPem, signedAt: "2026-12-21T00:00:00.000Z" });
  const bad = verifyIntegrityEnvelope({ a: 1 }, env, { publicKeyPem: otherPub });
  assert.equal(bad.ok, false);
  assert.equal(bad.signatureOk, false);
});

test("evidence graph: sealed node keeps hash chain valid and adds hybrid envelope", () => {
  const a = buildNode({ kind: "decision", ref: "BPI-1", title: "Decision", status: "verified" }, "GENESIS", "2026-12-21T00:00:00.000Z");
  const sealed = sealNode(a, { privateKeyPem: privPem, keyId: "k1", signedAt: "2026-12-21T00:00:01.000Z" });
  assert.equal(sealed.hash, a.hash);
  assert.equal(sealed.integrity.alg, "sha256+ed25519:v1");
  assert.ok(sealed.integrity.signature);
  const chain = verifyChain([sealed]);
  assert.equal(chain.ok, true);
});
