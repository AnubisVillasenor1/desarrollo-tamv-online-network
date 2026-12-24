import assert from "node:assert/strict";
import test from "node:test";
import { createHmac, generateKeyPairSync } from "node:crypto";

import {
  AES_256_GCM_ALG,
  AES_256_KEY_BYTES,
  AES_GCM_IV_BYTES,
  AES_GCM_TAG_BYTES,
  ED25519_SIGNATURE_BYTES,
  aes256GcmDecrypt,
  aes256GcmEncrypt,
  canonicalDigest,
  canonicalJson,
  constantTimeEqual,
  derivePseudoId,
  hmacSha256Base64,
  hmacSha256Hex,
  signCanonicalPayload,
  verifyCanonicalSignature,
} from "../lib/libreria/crypto.ts";

function ed25519() {
  return generateKeyPairSync("ed25519");
}

test("Ed25519 firma payload canónico por dominio y falla cerrado ante alteraciones", () => {
  const { publicKey, privateKey } = ed25519();
  const payload = { z: 1, a: { b: "texto", c: [true, null] } };
  const signature = signCanonicalPayload(privateKey, "TEST-DOMAIN-V1", payload);
  assert.equal(Buffer.from(signature, "base64").length, ED25519_SIGNATURE_BYTES);
  assert.equal(verifyCanonicalSignature(publicKey, "TEST-DOMAIN-V1", payload, signature), true);
  assert.equal(verifyCanonicalSignature(publicKey, "TEST-DOMAIN-V2", payload, signature), false);
  assert.equal(verifyCanonicalSignature(publicKey, "TEST-DOMAIN-V1", { ...payload, z: 2 }, signature), false);
  assert.equal(verifyCanonicalSignature(publicKey, "TEST-DOMAIN-V1", payload, `${signature}AA`), false);
  assert.equal(verifyCanonicalSignature(publicKey, "TEST-DOMAIN-V1", payload, ""), false);

  const other = ed25519();
  assert.equal(verifyCanonicalSignature(other.publicKey, "TEST-DOMAIN-V1", payload, signature), false);
  assert.throws(() => signCanonicalPayload(privateKey, "  ", payload), /dominio/u);
  assert.throws(() => signCanonicalPayload(publicKey, "TEST-DOMAIN-V1", payload), /clave private/u);
  assert.equal(verifyCanonicalSignature(privateKey, "TEST-DOMAIN-V1", payload, signature), false);
});

test("seudonimización HMAC determinista no devuelve el identificador ni el secreto", () => {
  const secret = "local-test-pseudonym-secret-0123456789";
  const idA = derivePseudoId("usuario-ejemplo-123", secret);
  const idB = derivePseudoId("usuario-ejemplo-123", secret);
  const idOther = derivePseudoId("usuario-ejemplo-123", "otro-secreto-local-9876543210");
  assert.equal(idA, idB);
  assert.match(idA, /^p_[0-9a-f]{24}$/u);
  assert.equal(idA.includes("usuario-ejemplo-123"), false);
  assert.equal(idA.includes(secret), false);
  assert.notEqual(idA, idOther);
  assert.equal(derivePseudoId("u", secret, 8).length, 10);
  assert.equal(derivePseudoId("u", secret, 64).length, 66);

  assert.throws(() => derivePseudoId("", secret), /userId/u);
  assert.throws(() => derivePseudoId("u", "corta"), /secret/u);
  assert.throws(() => derivePseudoId("u", secret, 7), /length/u);
  assert.throws(() => derivePseudoId("u", secret, 65), /length/u);
  assert.throws(() => derivePseudoId("u", secret, 8.5), /length/u);
});

test("HMAC-SHA256 hex/base64 son equivalentes y rechazan entradas inválidas", () => {
  const secret = "local-test-hmac-secret-0123456789";
  const payload = "mensaje canónico de prueba";
  const hex = hmacSha256Hex(secret, payload);
  const b64 = hmacSha256Base64(secret, payload);
  assert.equal(hex, createHmac("sha256", secret).update(payload, "utf8").digest("hex"));
  assert.equal(Buffer.from(b64, "base64").toString("hex"), hex);
  assert.equal(hmacSha256Hex(secret, payload), hex);
  assert.notEqual(hmacSha256Hex(secret, `${payload}!`), hex);
  assert.throws(() => hmacSha256Hex("", payload), /secret/u);
  assert.throws(() => hmacSha256Hex(secret, 123), /payload/u);
  assert.throws(() => hmacSha256Base64("", payload), /secret/u);
  assert.throws(() => hmacSha256Base64(secret, null), /payload/u);
});

test("comparación en tiempo constante distingue longitud y contenido", () => {
  const a = new Uint8Array([1, 2, 3, 4]);
  assert.equal(constantTimeEqual(a, new Uint8Array([1, 2, 3, 4])), true);
  assert.equal(constantTimeEqual(a, new Uint8Array([1, 2, 3, 5])), false);
  assert.equal(constantTimeEqual(a, new Uint8Array([1, 2, 3])), false);
  assert.equal(constantTimeEqual(new Uint8Array(), new Uint8Array()), true);
});

test("AES-256-GCM cifra y descifra con AAD y detecta manipulación", () => {
  const key = Buffer.alloc(AES_256_KEY_BYTES, 7);
  const iv = Buffer.alloc(AES_GCM_IV_BYTES, 9);
  const aad = "TAMV-TEST-AAD-V1";
  const plaintext = "contenido confidencial de prueba";
  const envelope = aes256GcmEncrypt(key, plaintext, { iv, aad });
  assert.equal(envelope.alg, AES_256_GCM_ALG);
  assert.equal(Buffer.from(envelope.iv, "base64").length, AES_GCM_IV_BYTES);
  assert.equal(Buffer.from(envelope.tag, "base64").length, AES_GCM_TAG_BYTES);
  assert.equal(envelope.ciphertext.includes(Buffer.from(plaintext).toString("base64")), false);
  assert.equal(aes256GcmDecrypt(key, envelope, { aad }), plaintext);

  assert.throws(() => aes256GcmDecrypt(key, envelope, { aad: "otro-aad" }));
  const tamperedTag = { ...envelope, tag: Buffer.alloc(AES_GCM_TAG_BYTES, 1).toString("base64") };
  assert.throws(() => aes256GcmDecrypt(key, tamperedTag, { aad }));
  const tamperedCiphertext = {
    ...envelope,
    ciphertext: Buffer.from("alterado", "utf8").toString("base64"),
  };
  assert.throws(() => aes256GcmDecrypt(key, tamperedCiphertext, { aad }));
  assert.throws(() => aes256GcmDecrypt(Buffer.alloc(AES_256_KEY_BYTES, 8), envelope, { aad }));
  assert.throws(() => aes256GcmEncrypt(Buffer.alloc(31), plaintext, { iv }));
  assert.throws(() => aes256GcmEncrypt(key, plaintext, { iv: Buffer.alloc(11) }), /iv/u);
  assert.throws(() => aes256GcmDecrypt(key, { ...envelope, alg: "aes-256-cbc" }), /alg/u);
});

test("JSON canónico y digest son deterministas y rechazan valores no serializables", () => {
  assert.equal(canonicalJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
  assert.equal(canonicalJson({ a: undefined, b: null }), '{"b":null}');
  assert.equal(canonicalDigest("TEST", { b: 1, a: 2 }), canonicalDigest("TEST", { a: 2, b: 1 }));
  assert.notEqual(canonicalDigest("TEST-A", { a: 1 }), canonicalDigest("TEST-B", { a: 1 }));
  assert.throws(() => canonicalJson(Number.NaN));
  assert.throws(() => canonicalJson(Number.POSITIVE_INFINITY));
  assert.throws(() => canonicalJson(() => null));
  assert.throws(() => canonicalDigest("", { a: 1 }), /dominio/u);
});
