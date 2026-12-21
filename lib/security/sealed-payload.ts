import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createPrivateKey,
  createPublicKey,
  hkdfSync,
  randomBytes,
  sign as edSign,
  verify as edVerify,
} from "node:crypto";

export type SealedAlg = "aes-256-gcm+sha256+ed25519:v1";

export interface SealedPayload {
  alg: SealedAlg;
  iv: string; // base64url (12 bytes)
  ciphertext: string; // base64url
  tag: string; // base64url (16 bytes)
  digest: string; // sha256 hex of canonical plaintext
  signature: string | null; // Ed25519 over digest (base64url)
  keyId: string | null;
  sealedAt: string;
}

export interface UnsealResult {
  ok: boolean;
  payload?: unknown;
  reason?: string;
  digestOk?: boolean;
  signatureOk?: boolean | "skipped";
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => JSON.stringify(k) + ":" + canonical(obj[k])).join(",")}}`;
}

export function sha256Hex(value: unknown): string {
  return createHash("sha256").update(canonical(value), "utf8").digest("hex");
}

function deriveAesKey(secret: string, salt: Buffer): Buffer {
  // HKDF-SHA256 derives a 32-byte AES-256 key from the provided secret.
  return Buffer.from(hkdfSync("sha256", Buffer.from(secret, "utf8"), salt, Buffer.from("tamv-sealed-payload:v1", "utf8"), 32));
}

function loadEd25519PrivateKey(pem: string) {
  const key = createPrivateKey(pem);
  if (key.asymmetricKeyType !== "ed25519") throw new Error("INTEGRITY_KEY_MUST_BE_ED25519");
  return key;
}

function loadEd25519PublicKey(pem: string) {
  const key = createPublicKey(pem);
  if (key.asymmetricKeyType !== "ed25519") throw new Error("PUBLIC_KEY_NOT_ED25519");
  return key;
}

/**
 * Hybrid protective envelope:
 * - AES-256-GCM encrypts the canonical payload (confidentiality).
 * - SHA-256 binds the plaintext digest (integrity).
 * - Ed25519 signs the digest when a private key is provided (authenticity/non-repudiation).
 *
 * This is NOT a claim of "unbreakable" security; it is a defense-in-depth building block.
 */
export function sealPayload(
  payload: unknown,
  opts: { encryptionSecret: string; privateKeyPem?: string | null; keyId?: string | null; sealedAt?: string },
): SealedPayload {
  if (!opts.encryptionSecret || opts.encryptionSecret.length < 32) {
    throw new Error("SEAL_ENCRYPTION_SECRET_TOO_WEAK");
  }
  const plain = Buffer.from(canonical(payload), "utf8");
  const digest = sha256Hex(payload);
  const iv = randomBytes(12);
  const salt = randomBytes(16);
  const key = deriveAesKey(opts.encryptionSecret, salt);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  // Bind context into AEAD so ciphertext cannot be replayed under a different purpose.
  cipher.setAAD(Buffer.from("tamv-sealed-payload:v1", "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();

  let signature: string | null = null;
  if (opts.privateKeyPem) {
    const priv = loadEd25519PrivateKey(opts.privateKeyPem);
    signature = edSign(null, Buffer.from(digest, "hex"), priv).toString("base64url");
  }

  // Store salt alongside iv (salt || iv) to keep format compact.
  const ivPacked = Buffer.concat([salt, iv]).toString("base64url");
  return {
    alg: "aes-256-gcm+sha256+ed25519:v1",
    iv: ivPacked,
    ciphertext: ciphertext.toString("base64url"),
    tag: tag.toString("base64url"),
    digest,
    signature,
    keyId: opts.keyId ?? null,
    sealedAt: opts.sealedAt ?? new Date().toISOString(),
  };
}

export function unsealPayload(
  sealed: SealedPayload,
  opts: { encryptionSecret: string; publicKeyPem?: string | null },
): UnsealResult {
  if (sealed.alg !== "aes-256-gcm+sha256+ed25519:v1") {
    return { ok: false, reason: "UNSUPPORTED_ALG" };
  }
  if (!opts.encryptionSecret || opts.encryptionSecret.length < 32) {
    return { ok: false, reason: "SEAL_ENCRYPTION_SECRET_TOO_WEAK" };
  }
  try {
    const packed = Buffer.from(sealed.iv, "base64url");
    if (packed.length !== 28) return { ok: false, reason: "INVALID_IV" };
    const salt = packed.subarray(0, 16);
    const iv = packed.subarray(16, 28);
    const key = deriveAesKey(opts.encryptionSecret, salt);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from("tamv-sealed-payload:v1", "utf8"));
    decipher.setAuthTag(Buffer.from(sealed.tag, "base64url"));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(sealed.ciphertext, "base64url")),
      decipher.final(),
    ]);
    const text = plain.toString("utf8");
    const payload = JSON.parse(text) as unknown;
    const digest = sha256Hex(payload);
    const digestOk = digest === sealed.digest;
    if (!digestOk) return { ok: false, reason: "DIGEST_MISMATCH", digestOk: false, signatureOk: "skipped" };

    let signatureOk: boolean | "skipped" = "skipped";
    if (sealed.signature) {
      if (!opts.publicKeyPem) return { ok: false, reason: "PUBLIC_KEY_REQUIRED", digestOk: true, signatureOk: false };
      const pub = loadEd25519PublicKey(opts.publicKeyPem);
      signatureOk = edVerify(null, Buffer.from(sealed.digest, "hex"), pub, Buffer.from(sealed.signature, "base64url"));
      if (!signatureOk) return { ok: false, reason: "SIGNATURE_INVALID", digestOk: true, signatureOk: false };
    }
    return { ok: true, payload, digestOk: true, signatureOk };
  } catch {
    return { ok: false, reason: "UNSEAL_FAILED" };
  }
}
