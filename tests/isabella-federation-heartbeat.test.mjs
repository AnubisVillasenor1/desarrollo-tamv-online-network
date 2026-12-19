import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { canonicalJson } from "../lib/isabella/mlops-crypto.ts";
import { verifySignedFederationHeartbeat } from "../lib/isabella/federation-heartbeat.ts";

const NOW = Date.parse("2026-12-19T12:00:00.000Z");
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const publicDer = publicKey.export({ type: "spki", format: "der" });
const publicKeyHex = publicDer.subarray(publicDer.length - 32).toString("hex");
const trusted = { "F4:node-research-01": publicKeyHex };

function signedHeartbeat(overrides = {}) {
  const payload = {
    schema: "tamv.isabella.federation-heartbeat.v1",
    federation: "F4",
    nodeId: "node-research-01",
    sequence: 1,
    issuedAt: new Date(NOW).toISOString(),
    nonce: "nonce_12345678901234567890",
    ...overrides,
  };
  const signatureBase64 = sign(null, Buffer.from(canonicalJson(payload), "utf8"), privateKey).toString("base64");
  return { ...payload, signatureBase64 };
}

test("verifies a trusted Ed25519 federation heartbeat and returns canonical payload digest", () => {
  const result = verifySignedFederationHeartbeat(signedHeartbeat(), trusted, NOW);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.heartbeat.federation, "F4");
  assert.equal(result.heartbeat.sequence, 1);
  assert.match(result.heartbeat.payloadSha256, /^[a-f0-9]{64}$/);
});

test("fails closed for an unregistered node, stale timestamp and modified signature payload", () => {
  const heartbeat = signedHeartbeat();
  assert.deepEqual(verifySignedFederationHeartbeat(heartbeat, {}, NOW), { ok: false, code: "UNTRUSTED_NODE" });
  assert.deepEqual(
    verifySignedFederationHeartbeat(signedHeartbeat({ issuedAt: new Date(NOW - 121_000).toISOString() }), trusted, NOW),
    { ok: false, code: "STALE_HEARTBEAT" },
  );
  assert.deepEqual(
    verifySignedFederationHeartbeat({ ...heartbeat, sequence: 2 }, trusted, NOW),
    { ok: false, code: "INVALID_SIGNATURE" },
  );
});

test("rejects malformed federation, sequence and nonce before crypto verification", () => {
  assert.deepEqual(verifySignedFederationHeartbeat({ federation: "F8" }, trusted, NOW), { ok: false, code: "INVALID_HEARTBEAT" });
  assert.deepEqual(verifySignedFederationHeartbeat(signedHeartbeat({ sequence: 0 }), trusted, NOW), { ok: false, code: "INVALID_HEARTBEAT" });
  assert.deepEqual(verifySignedFederationHeartbeat(signedHeartbeat({ nonce: "short" }), trusted, NOW), { ok: false, code: "INVALID_HEARTBEAT" });
});

test("migration and route keep replay protection and trust configuration explicit", () => {
  const migration = readFileSync(new URL("../migrations/0058_isabella_runtime_state.sql", import.meta.url), "utf8");
  const route = readFileSync(new URL("../app/api/v2/msr/isabella/heartbeat/route.ts", import.meta.url), "utf8");
  const store = readFileSync(new URL("../lib/isabella/federation-heartbeat-store.ts", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.isabella_replay_nonces/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.isabella_federation_state/);
  assert.match(route, /ISABELLA_HEPTA_TRUSTED_PUBLIC_KEYS_JSON/);
  assert.match(route, /HEARTBEAT_TRUST_STORE_NOT_CONFIGURED/);
  assert.match(route, /enforcePublicRateLimit/);
  assert.match(store, /ON CONFLICT \(scope, nonce\) DO NOTHING/);
  assert.match(store, /last_seq < EXCLUDED\.last_seq/);
  assert.match(store, /INTERVAL '1 day'/);
});
