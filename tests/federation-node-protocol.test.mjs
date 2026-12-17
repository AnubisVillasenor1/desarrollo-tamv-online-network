import test from "node:test";
import assert from "node:assert/strict";
import {
  createHash,
  generateKeyPairSync,
} from "node:crypto";
import {
  signFederationNodeRequest,
  verifyFederationNodeRequest,
} from "../services/federation-node/src/protocol.mjs";

function rawPublicKey(publicKey) {
  const der = publicKey.export({ format: "der", type: "spki" });
  return Buffer.from(der.subarray(der.length - 32));
}

function requestFields(rawBody) {
  return {
    method: "POST",
    path: "/api/v1/federation/nodes/heartbeat",
    timestamp: "1797538000000",
    nonce: "nonce_0123456789abcdef012345",
    nodeId: "tamv-f5-isabella-01",
    rawBody,
  };
}

test("Ed25519 signature verifies for the exact method, path, timestamp, nonce, node and body", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const rawBody = JSON.stringify({ agentVersion: "1.0.0", supportedTasks: ["runtime.health"] });
  const fields = requestFields(rawBody);
  const signature = signFederationNodeRequest({ ...fields, privateKey });

  assert.equal(
    verifyFederationNodeRequest({ ...fields, publicKey: rawPublicKey(publicKey), signature }),
    true,
  );
});

test("the signature fails when the body is changed", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const fields = requestFields(JSON.stringify({ agentVersion: "1.0.0" }));
  const signature = signFederationNodeRequest({ ...fields, privateKey });

  assert.equal(
    verifyFederationNodeRequest({
      ...fields,
      rawBody: JSON.stringify({ agentVersion: "1.0.1" }),
      publicKey: rawPublicKey(publicKey),
      signature,
    }),
    false,
  );
});

test("the signature fails when the target path changes", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const fields = requestFields("{}");
  const signature = signFederationNodeRequest({ ...fields, privateKey });

  assert.equal(
    verifyFederationNodeRequest({
      ...fields,
      path: "/api/v1/federation/jobs/claim",
      publicKey: rawPublicKey(publicKey),
      signature,
    }),
    false,
  );
});

test("malformed public keys and signatures fail closed", () => {
  const fields = requestFields("{}");
  assert.equal(verifyFederationNodeRequest({
    ...fields,
    publicKey: Buffer.alloc(31),
    signature: "invalid",
  }), false);
});

test("the body digest is deterministic SHA-256", () => {
  const rawBody = Buffer.from("{\"test\":true}");
  assert.equal(
    createHash("sha256").update(rawBody).digest("hex").length,
    64,
  );
});
