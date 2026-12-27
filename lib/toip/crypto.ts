/**
 * Claves y firmas Ed25519 para TOIP 0.2.
 *
 * Usa la implementación Ed25519 de Node.js (`node:crypto`). TOIP representa las
 * claves como 32 bytes crudos en base64; aquí se envuelven en DER SPKI/PKCS#8
 * únicamente para el consumo de `node:crypto`. No se implementa criptografía
 * propia.
 */
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";

import { ToipError } from "./errors.ts";

export const SIG_ALG = "Ed25519" as const;

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const ED25519_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");
const ED25519_KEY_BYTES = 32;
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u;

export function b64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

export function unb64(value: string): Buffer {
  if (typeof value !== "string" || value.length === 0 || !BASE64_PATTERN.test(value)) {
    throw new ToipError("Base64 inválido");
  }
  const decoded = Buffer.from(value, "base64");
  if (decoded.toString("base64") !== value) throw new ToipError("Base64 inválido");
  return decoded;
}

export function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

export function sha512Hex(data: string | Uint8Array): string {
  return createHash("sha512").update(data).digest("hex");
}

export function keyIdOf(publicRaw: Uint8Array): string {
  return sha256Hex(publicRaw).slice(0, 32);
}

export function publicKeyFromRaw(publicRaw: Uint8Array): KeyObject {
  if (!(publicRaw instanceof Uint8Array) || publicRaw.length !== ED25519_KEY_BYTES) {
    throw new ToipError("Clave pública Ed25519 inválida");
  }
  return createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(publicRaw)]),
    format: "der",
    type: "spki",
  });
}

export function rawPublicKeyOf(key: KeyObject): Buffer {
  const der = key.export({ format: "der", type: "spki" });
  if (!Buffer.isBuffer(der) || der.length !== ED25519_SPKI_PREFIX.length + ED25519_KEY_BYTES) {
    throw new ToipError("Clave pública Ed25519 inválida");
  }
  return der.subarray(ED25519_SPKI_PREFIX.length);
}

export function privateKeyFromSeed(seed: Uint8Array): KeyObject {
  if (!(seed instanceof Uint8Array) || seed.length !== ED25519_KEY_BYTES) {
    throw new ToipError("La semilla debe tener 32 bytes");
  }
  return createPrivateKey({
    key: Buffer.concat([ED25519_PKCS8_PREFIX, Buffer.from(seed)]),
    format: "der",
    type: "pkcs8",
  });
}

export function generateSeed(): Buffer {
  return randomBytes(ED25519_KEY_BYTES);
}

export function signEd25519(message: Uint8Array, privateKey: KeyObject): Buffer {
  return sign(null, message, privateKey);
}

export function verifyEd25519(message: Uint8Array, signature: Uint8Array, publicRaw: Uint8Array): boolean {
  try {
    return verify(null, message, publicKeyFromRaw(publicRaw), signature);
  } catch {
    return false;
  }
}

export function parseSeedBase64(value: string): Buffer {
  const seed = unb64(value.trim());
  if (seed.length !== ED25519_KEY_BYTES) throw new ToipError("La semilla debe tener 32 bytes");
  return seed;
}

export function parseSeedHex(value: string): Buffer {
  const clean = value.trim();
  if (!/^[0-9a-fA-F]{64}$/u.test(clean)) throw new ToipError("La semilla debe tener 32 bytes");
  return Buffer.from(clean, "hex");
}
