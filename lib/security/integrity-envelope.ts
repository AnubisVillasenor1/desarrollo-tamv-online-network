import { createHash, createPrivateKey, createPublicKey, sign, verify, randomBytes } from "node:crypto";

export type IntegrityAlg = "sha256+ed25519:v1";

export interface IntegrityEnvelope {
  alg: IntegrityAlg;
  digest: string; // sha256 hex of canonical payload
  signature: string | null; // base64url ed25519 signature, null when no signing key configured
  keyId: string | null;
  signedAt: string;
}

export interface VerifyResult {
  ok: boolean;
  digestOk: boolean;
  signatureOk: boolean | "skipped";
  reason?: string;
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

function loadPrivateKey(pem: string) {
  return createPrivateKey(pem);
}

function loadPublicKey(pem: string) {
  return createPublicKey(pem);
}

export function createIntegrityEnvelope(
  payload: unknown,
  opts?: { privateKeyPem?: string | null; keyId?: string | null; signedAt?: string },
): IntegrityEnvelope {
  const digest = sha256Hex(payload);
  const signedAt = opts?.signedAt ?? new Date().toISOString();
  const keyId = opts?.keyId ?? null;
  let signature: string | null = null;
  if (opts?.privateKeyPem) {
    const key = loadPrivateKey(opts.privateKeyPem);
    if (key.asymmetricKeyType !== "ed25519") {
      throw new Error("INTEGRITY_KEY_MUST_BE_ED25519");
    }
    signature = sign(null, Buffer.from(digest, "hex"), key).toString("base64url");
  }
  return { alg: "sha256+ed25519:v1", digest, signature, keyId, signedAt };
}

export function verifyIntegrityEnvelope(
  payload: unknown,
  envelope: IntegrityEnvelope,
  opts?: { publicKeyPem?: string | null },
): VerifyResult {
  if (envelope.alg !== "sha256+ed25519:v1") {
    return { ok: false, digestOk: false, signatureOk: false, reason: "UNSUPPORTED_ALG" };
  }
  const expected = sha256Hex(payload);
  const digestOk = expected === envelope.digest;
  if (!digestOk) return { ok: false, digestOk: false, signatureOk: "skipped", reason: "DIGEST_MISMATCH" };

  if (!envelope.signature) {
    return { ok: true, digestOk: true, signatureOk: "skipped" };
  }
  if (!opts?.publicKeyPem) {
    return { ok: false, digestOk: true, signatureOk: false, reason: "PUBLIC_KEY_REQUIRED" };
  }
  try {
    const key = loadPublicKey(opts.publicKeyPem);
    if (key.asymmetricKeyType !== "ed25519") {
      return { ok: false, digestOk: true, signatureOk: false, reason: "PUBLIC_KEY_NOT_ED25519" };
    }
    const signatureOk = verify(null, Buffer.from(envelope.digest, "hex"), key, Buffer.from(envelope.signature, "base64url"));
    return signatureOk
      ? { ok: true, digestOk: true, signatureOk: true }
      : { ok: false, digestOk: true, signatureOk: false, reason: "SIGNATURE_INVALID" };
  } catch {
    return { ok: false, digestOk: true, signatureOk: false, reason: "SIGNATURE_VERIFY_ERROR" };
  }
}

export function randomIntegrityNonce(bytes = 16): string {
  return randomBytes(bytes).toString("hex");
}
