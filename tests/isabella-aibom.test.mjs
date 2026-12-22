import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";
import { buildAibomRegistrationPayload } from "../scripts/isabella-aibom.mjs";
import { aibomSigningPayload, sha256Hex, verifyAibomSignature } from "../lib/isabella/mlops-crypto.ts";

function pair() {
  const keys = generateKeyPairSync("ed25519");
  const der = keys.publicKey.export({ format: "der", type: "spki" });
  return { privateKeyPem: keys.privateKey.export({ format: "pem", type: "pkcs8" }), publicKeyHex: der.subarray(der.length - 32).toString("hex") };
}

test("AIBOM generator creates a verifiable manifest bound to distinct registry and native IDs", () => {
  const key = pair();
  const input = { modelId: "f30d0c5b-8cc9-4b2f-ae42-49bde61a1f11", nativeModelId: "tamv-hidalgo:binary-logistic:0123456789ab:abcdef01",
    modelName: "isabella-native", version: "1.0.0", weightsSha256: "a".repeat(64), datasetSha256: "b".repeat(64), datasetId: "dataset-v1" };
  const result = buildAibomRegistrationPayload(input, key.privateKeyPem, key.publicKeyHex, "2026-12-18T20:00:00.000Z");
  const manifest = result.manifest;
  const verified = verifyAibomSignature({
    modelId: result.modelId, spdxId: manifest.spdxId, schemaVersion: manifest.schemaVersion,
    weightsSha256: input.weightsSha256, weightsUri: "tamv-db://isabella_ml_models/" + input.nativeModelId,
    manifestJson: manifest.manifestJson, signedPayloadHash: manifest.signedPayloadHash,
    ed25519Signature: manifest.ed25519Signature, signerPublicKeyHex: manifest.signerPublicKeyHex,
  }, key.publicKeyHex);
  assert.equal(verified.ok, true);
  assert.equal(result.nativeModelId, input.nativeModelId);
  assert.equal(manifest.signedPayloadHash, sha256Hex(aibomSigningPayload({
    modelId: result.modelId, spdxId: manifest.spdxId, schemaVersion: manifest.schemaVersion,
    weightsSha256: input.weightsSha256, weightsUri: "tamv-db://isabella_ml_models/" + input.nativeModelId,
    manifestJson: manifest.manifestJson,
  })));
});

test("AIBOM generator fails closed for mismatched keys and invalid identifiers", () => {
  const key = pair();
  assert.throws(() => buildAibomRegistrationPayload({ modelId: "not-a-uuid" }, key.privateKeyPem, key.publicKeyHex), /AIBOM_INPUT_INVALID/);
  assert.throws(() => buildAibomRegistrationPayload({ modelId: "f30d0c5b-8cc9-4b2f-ae42-49bde61a1f11", nativeModelId: "native:1",
    modelName: "model", version: "1.0.0", weightsSha256: "a".repeat(64), datasetSha256: "b".repeat(64) },
    key.privateKeyPem, "c".repeat(64)), /AIBOM_SIGNING_KEY_PAIR_MISMATCH/);
});
