/**
 * Primitivas criptográficas locales compartidas por los módulos de la Librería
 * Maestra. No generan claves, no acceden a red ni almacenan secretos.
 *
 * - Ed25519 para firmas verificables de decisiones y solicitudes ARCO.
 * - HMAC-SHA256 para seudonimización y firmas de servicio.
 * - AES-256-GCM para sobres cifrados; la clave de 32 bytes la aporta el llamador.
 */

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  sign as cryptoSign,
  timingSafeEqual,
  verify as cryptoVerify,
  type KeyObject,
} from "node:crypto";

import {
  canonicalDigest,
  canonicalJson,
  requireRecord,
  requireString,
} from "../governance/canonical-json.ts";

export { canonicalDigest, canonicalJson };

export const AES_256_GCM_ALG = "aes-256-gcm" as const;
export const AES_256_KEY_BYTES = 32;
export const AES_GCM_IV_BYTES = 12;
export const AES_GCM_TAG_BYTES = 16;
export const ED25519_SIGNATURE_BYTES = 64;

export interface AesGcmEnvelope {
  readonly alg: typeof AES_256_GCM_ALG;
  readonly iv: string;
  readonly tag: string;
  readonly ciphertext: string;
}

function requireEd25519Key(key: unknown, kind: "private" | "public", name: string): KeyObject {
  if (
    typeof key !== "object" ||
    key === null ||
    (key as KeyObject).type !== (kind === "private" ? "private" : "public") ||
    (key as KeyObject).asymmetricKeyType !== "ed25519"
  ) {
    throw new Error(`${name}: se requiere una clave ${kind} Ed25519`);
  }
  return key as KeyObject;
}

function canonicalSignedBytes(domain: string, payload: unknown): Buffer {
  if (typeof domain !== "string" || domain.trim().length === 0) {
    throw new Error("dominio de firma obligatorio");
  }
  return Buffer.from(canonicalJson({ domain, payload }), "utf8");
}

export function signCanonicalPayload(
  privateKey: KeyObject,
  domain: string,
  payload: unknown,
): string {
  const key = requireEd25519Key(privateKey, "private", "privateKey");
  return cryptoSign(null, canonicalSignedBytes(domain, payload), key).toString("base64");
}

export function verifyCanonicalSignature(
  publicKey: KeyObject,
  domain: string,
  payload: unknown,
  signatureBase64: unknown,
): boolean {
  try {
    if (typeof signatureBase64 !== "string" || signatureBase64.length === 0) return false;
    const signature = Buffer.from(signatureBase64, "base64");
    if (signature.length !== ED25519_SIGNATURE_BYTES) return false;
    if (signature.toString("base64") !== signatureBase64) return false;
    const key = requireEd25519Key(publicKey, "public", "publicKey");
    return cryptoVerify(null, canonicalSignedBytes(domain, payload), key, signature);
  } catch {
    return false;
  }
}

export function derivePseudoId(userId: string, secret: string, length = 24): string {
  requireString("userId", userId, 256);
  if (typeof secret !== "string" || secret.length < 16) {
    throw new Error("secret: se requiere una clave de al menos 16 caracteres");
  }
  if (!Number.isInteger(length) || length < 8 || length > 64) {
    throw new Error("length: entero entre 8 y 64");
  }
  const hex = createHmac("sha256", secret).update(userId, "utf8").digest("hex");
  return `p_${hex.slice(0, length)}`;
}

export function hmacSha256Hex(secret: string, payload: string): string {
  if (typeof secret !== "string" || secret.length === 0) {
    throw new Error("secret: cadena no vacía obligatoria");
  }
  if (typeof payload !== "string") throw new Error("payload: cadena obligatoria");
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function hmacSha256Base64(secret: string, payload: string): string {
  if (typeof secret !== "string" || secret.length === 0) {
    throw new Error("secret: cadena no vacía obligatoria");
  }
  if (typeof payload !== "string") throw new Error("payload: cadena obligatoria");
  return createHmac("sha256", secret).update(payload, "utf8").digest("base64");
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function requireKeyBytes(key: unknown, name = "key"): Buffer {
  if (!(key instanceof Uint8Array) || key.byteLength !== AES_256_KEY_BYTES) {
    throw new Error(`${name}: se requiere una clave de ${AES_256_KEY_BYTES} bytes`);
  }
  return Buffer.from(key);
}

function requireIv(iv: unknown): Buffer {
  if (!(iv instanceof Uint8Array) || iv.byteLength !== AES_GCM_IV_BYTES) {
    throw new Error(`iv: se requieren ${AES_GCM_IV_BYTES} bytes`);
  }
  return Buffer.from(iv);
}

export function aes256GcmEncrypt(
  key: Uint8Array,
  plaintext: string | Uint8Array,
  options: { iv: Uint8Array; aad?: string },
): AesGcmEnvelope {
  const keyBytes = requireKeyBytes(key);
  const iv = requireIv(options?.iv);
  const data = typeof plaintext === "string" ? Buffer.from(plaintext, "utf8") : Buffer.from(plaintext);
  const cipher = createCipheriv(AES_256_GCM_ALG, keyBytes, iv);
  if (options.aad !== undefined) cipher.setAAD(Buffer.from(options.aad, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(data), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    alg: AES_256_GCM_ALG,
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

export function aes256GcmDecrypt(
  key: Uint8Array,
  envelope: AesGcmEnvelope,
  options: { aad?: string } = {},
): string {
  const keyBytes = requireKeyBytes(key);
  const record = requireRecord("envelope", envelope);
  if (record.alg !== AES_256_GCM_ALG) throw new Error("envelope.alg: se requiere aes-256-gcm");
  const iv = Buffer.from(requireString("envelope.iv", record.iv, 64), "base64");
  const tag = Buffer.from(requireString("envelope.tag", record.tag, 64), "base64");
  const ciphertext = Buffer.from(requireString("envelope.ciphertext", record.ciphertext, 4_000_000), "base64");
  if (iv.length !== AES_GCM_IV_BYTES || tag.length !== AES_GCM_TAG_BYTES) {
    throw new Error("envelope: IV o etiqueta GCM con longitud inválida");
  }
  const decipher = createDecipheriv(AES_256_GCM_ALG, keyBytes, iv);
  if (options.aad !== undefined) decipher.setAAD(Buffer.from(options.aad, "utf8"));
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
}
