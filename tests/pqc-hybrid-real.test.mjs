import assert from "node:assert/strict";
import test from "node:test";
import {
  generateHybridKemKeyPair,
  generateHybridSigningKeyPair,
  hybridOpenV2,
  hybridSealV2,
  hybridSign,
  hybridVerify,
  pqcAvailability,
  pqcCapabilities,
} from "../lib/crypto/pqc-hybrid.ts";

test("PQX híbrido X25519+ML-KEM-768 sella y abre con sobre v2", async () => {
  const availability = pqcAvailability();
  assert.equal(availability.mlKem, true, "el runtime debe exponer ML-KEM-768 para esta prueba");
  const recipient = generateHybridKemKeyPair();
  const envelope = await hybridSealV2(recipient.publicKey, "evidencia TAMV poscuántica");
  assert.equal(envelope.version, 2);
  assert.equal(envelope.pqc, "ml-kem-768");
  assert.equal(Buffer.from(envelope.mlKemCiphertext, "base64url").length, 1088);
  assert.equal(await hybridOpenV2(recipient.privateKey, envelope), "evidencia TAMV poscuántica");
});

test("PQX híbrido rechaza degradación a v1 y claves ajenas", async () => {
  const recipient = generateHybridKemKeyPair();
  const other = generateHybridKemKeyPair();
  const envelope = await hybridSealV2(recipient.publicKey, "secreto");

  await assert.rejects(
    () => hybridOpenV2(other.privateKey, envelope),
    /PQC_DOWNGRADE_REJECTED|unable to authenticate|Invalid/i,
  );
  await assert.rejects(
    () => hybridOpenV2(recipient.privateKey, { ...envelope, pqc: "gated" }),
    /PQC_DOWNGRADE_REJECTED/,
  );

  const tampered = { ...envelope, mlKemCiphertext: Buffer.alloc(1088, 7).toString("base64url") };
  await assert.rejects(() => hybridOpenV2(recipient.privateKey, tampered));
});

test("Firma híbrida Ed25519+ML-DSA-65 exige ambas firmas", () => {
  assert.equal(pqcAvailability().mlDsa, true, "el runtime debe exponer ML-DSA-65 para esta prueba");
  const pair = generateHybridSigningKeyPair();
  const signature = hybridSign(pair.privateKey, "recibo TOIP");
  assert.equal(signature.alg, "ed25519+ml-dsa-65");
  assert.equal(Buffer.from(signature.mlDsa65, "base64url").length, 3309);

  const ok = hybridVerify(pair.publicKey, "recibo TOIP", signature);
  assert.deepEqual(ok, { valid: true, ed25519: true, mlDsa65: true });

  const wrongMessage = hybridVerify(pair.publicKey, "recibo TOIP alterado", signature);
  assert.equal(wrongMessage.valid, false);

  const brokenClassic = hybridVerify(
    pair.publicKey,
    "recibo TOIP",
    { ...signature, ed25519: Buffer.alloc(64, 1).toString("base64url") },
  );
  assert.deepEqual(brokenClassic, { valid: false, ed25519: false, mlDsa65: true });

  const brokenPqc = hybridVerify(
    pair.publicKey,
    "recibo TOIP",
    { ...signature, mlDsa65: Buffer.alloc(3309, 1).toString("base64url") },
  );
  assert.deepEqual(brokenPqc, { valid: false, ed25519: true, mlDsa65: false });

  const wrongKey = generateHybridSigningKeyPair();
  assert.equal(hybridVerify(wrongKey.publicKey, "recibo TOIP", signature).valid, false);
});

test("pqcCapabilities declara el KEM y la firma realmente cableados", () => {
  const capabilities = pqcCapabilities();
  assert.equal(capabilities.kem, "x25519+ml-kem-768");
  assert.equal(capabilities.signature, "ed25519+ml-dsa-65");
  assert.equal(capabilities.envelopeVersion, 2);
  assert.equal(capabilities.available, true);
  assert.deepEqual(capabilities.blockedBy, []);
});
