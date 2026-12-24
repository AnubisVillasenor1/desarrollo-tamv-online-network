import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createPublicKey } from "node:crypto";
import { generateToipEd25519KeyPair } from "../lib/toip/v0_3.ts";
import { PostgresToipIssuerKeyRegistry } from "../lib/toip/postgres-issuer-key-registry.ts";

function fixturePool() {
  let calls = 0;
  return {
    get calls() { return calls; },
    async query() { calls += 1; throw new Error("unexpected database query"); },
    async connect() { calls += 1; throw new Error("unexpected database connection"); },
  };
}

function keyFixture() {
  const pair = generateToipEd25519KeyPair();
  const der = createPublicKey(pair.publicKeyPem).export({ type: "spki", format: "der" });
  const publicKeyDerBase64 = der.toString("base64");
  const keyFingerprint = createHash("sha256").update(der).digest("hex");
  return { publicKeyDerBase64, keyFingerprint };
}

test("TOIP key registry fails closed when F1 rejects initial binding", async () => {
  const pool = fixturePool();
  const registry = new PostgresToipIssuerKeyRegistry(pool, async () => false);
  const key = keyFixture();
  await assert.rejects(
    registry.bindInitialKey({ issuer: "tamv:test-issuer", ...key, f1Authorization: "untrusted-assertion" }),
    /F1_AUTHORIZATION_REJECTED/,
  );
  assert.equal(pool.calls, 0, "rejected F1 authorization must not touch persistence");
});

test("TOIP key registry fails closed when F1 verifier throws", async () => {
  const pool = fixturePool();
  const registry = new PostgresToipIssuerKeyRegistry(pool, async () => { throw new Error("verifier unavailable"); });
  const key = keyFixture();
  await assert.rejects(
    registry.bindInitialKey({ issuer: "tamv:test-issuer", ...key, f1Authorization: "assertion" }),
    /F1_AUTHORIZATION_REJECTED/,
  );
  assert.equal(pool.calls, 0, "unavailable F1 authority must not touch persistence");
});

test("TOIP key registry rejects mismatched key fingerprints before authorization", async () => {
  const pool = fixturePool();
  let verifierCalls = 0;
  const registry = new PostgresToipIssuerKeyRegistry(pool, async () => { verifierCalls += 1; return true; });
  const key = keyFixture();
  await assert.rejects(
    registry.bindInitialKey({ issuer: "tamv:test-issuer", ...key, keyFingerprint: "0".repeat(64), f1Authorization: "assertion" }),
    /TOIP key fingerprint mismatch/,
  );
  assert.equal(verifierCalls, 0);
  assert.equal(pool.calls, 0);
});
