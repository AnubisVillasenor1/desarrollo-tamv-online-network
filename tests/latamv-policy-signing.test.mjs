import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync } from "node:crypto";

import {
  assembleSignedEnvelope,
  createDetachedSignature,
  preparePolicy,
  verifySignedEnvelope,
} from "../scripts/latamv-policy-sign.mjs";

const NOW = new Date("2026-12-07T12:00:00.000Z");
const template = {
  schema: "LATAMV-HEPTAFEDERATED-POLICY-V1",
  revision: 7,
  rules: [{
    id: "allow-model",
    federation: "cognition",
    surface: "network",
    effect: "ALLOW",
    actions: ["invoke"],
    principals: ["*"],
    tenants: ["tamv"],
    resources: ["provider:vercel-ai-gateway"],
    maxRiskScore: 60,
  }],
};

function fixture(federations = ["governance", "identity"]) {
  const signers = ["policy-governance", "policy-identity"].map((key_id, index) => {
    const pair = generateKeyPairSync("ed25519");
    return {
      key_id,
      federation: federations[index],
      privateKeyPem: pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      publicKeyPem: pair.publicKey.export({ type: "spki", format: "pem" }).toString(),
    };
  });
  const manifest = {
    keys: signers.map((signer) => ({
      key_id: signer.key_id,
      algorithm: "Ed25519",
      public_key: signer.publicKeyPem,
      federation: signer.federation,
      status: "active",
    })),
  };
  return { signers, manifest };
}

test("policy prepare/sign/assemble verifies a two-federation quorum without combining private keys", () => {
  const { signers, manifest } = fixture();
  const policy = preparePolicy(template, 240, NOW);
  const detached = signers.map((signer) =>
    createDetachedSignature(policy, manifest, signer.key_id, signer.privateKeyPem, NOW));
  const envelope = assembleSignedEnvelope(policy, manifest, detached, NOW);
  const report = verifySignedEnvelope(envelope, manifest, NOW);
  assert.equal(report.valid, true);
  assert.equal(report.revision, 7);
  assert.deepEqual(new Set(report.federations), new Set(["governance", "identity"]));
});

test("policy assembly rejects two signatures from the same federation", () => {
  const { signers, manifest } = fixture(["governance", "governance"]);
  const policy = preparePolicy(template, 240, NOW);
  const detached = signers.map((signer) =>
    createDetachedSignature(policy, manifest, signer.key_id, signer.privateKeyPem, NOW));
  assert.throws(
    () => assembleSignedEnvelope(policy, manifest, detached, NOW),
    /SIGNATURE_QUORUM_MUST_SPAN_TWO_FEDERATIONS/,
  );
});

test("policy signing rejects a private key that does not match the trusted manifest", () => {
  const { signers, manifest } = fixture();
  const policy = preparePolicy(template, 240, NOW);
  const impostor = generateKeyPairSync("ed25519").privateKey
    .export({ type: "pkcs8", format: "pem" }).toString();
  assert.throws(
    () => createDetachedSignature(policy, manifest, signers[0].key_id, impostor, NOW),
    /PRIVATE_KEY_DOES_NOT_MATCH_MANIFEST/,
  );
});

test("prepared policy expires and cannot be signed outside its validity window", () => {
  const { signers, manifest } = fixture();
  const policy = preparePolicy(template, 30, NOW);
  assert.throws(
    () => createDetachedSignature(policy, manifest, signers[0].key_id, signers[0].privateKeyPem,
      new Date(NOW.getTime() + 31_000)),
    /POLICY_WINDOW_INVALID_OR_EXPIRED/,
  );
});
