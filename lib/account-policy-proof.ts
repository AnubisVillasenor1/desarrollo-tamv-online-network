import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { ACCOUNT_POLICY_VERSION } from "./account-policy.ts"

const PROOF_TTL_MS = 30 * 60 * 1000
const MAX_FUTURE_SKEW_MS = 60 * 1000
const MIN_SECRET_LENGTH = 32

type ProofEnvironment = Readonly<Record<string, string | undefined>>
type ProofPayload = Readonly<{
  version: 1
  emailHash: string
  policyVersion: string
  issuedAt: number
  expiresAt: number
  nonce: string
}>

function normalizedEmailHash(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("base64url")
}

function getSigningSecret(env: ProofEnvironment): string {
  const secret = env.BETTER_AUTH_SECRET?.trim() ?? ""
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error("Account policy proof signing is not configured.")
  }
  return secret
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url")
}

export function createAccountPolicyProof(
  email: string,
  env: ProofEnvironment = process.env,
  now = Date.now(),
): string {
  const payload: ProofPayload = {
    version: 1,
    emailHash: normalizedEmailHash(email),
    policyVersion: ACCOUNT_POLICY_VERSION,
    issuedAt: now,
    expiresAt: now + PROOF_TTL_MS,
    nonce: randomBytes(16).toString("base64url"),
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  return `${encodedPayload}.${sign(encodedPayload, getSigningSecret(env))}`
}

export function verifyAccountPolicyProof(
  proof: string,
  email: string,
  env: ProofEnvironment = process.env,
  now = Date.now(),
): boolean {
  if (proof.length > 2048 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(proof)) return false

  const [encodedPayload, suppliedSignature] = proof.split(".")
  try {
    const secret = getSigningSecret(env)
    const expectedSignature = Buffer.from(sign(encodedPayload, secret), "base64url")
    const actualSignature = Buffer.from(suppliedSignature, "base64url")
    if (actualSignature.toString("base64url") !== suppliedSignature) return false
    if (expectedSignature.length !== actualSignature.length || !timingSafeEqual(expectedSignature, actualSignature)) return false

    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as Partial<ProofPayload>
    return payload.version === 1
      && payload.policyVersion === ACCOUNT_POLICY_VERSION
      && typeof payload.emailHash === "string"
      && payload.emailHash === normalizedEmailHash(email)
      && typeof payload.issuedAt === "number"
      && payload.issuedAt <= now + MAX_FUTURE_SKEW_MS
      && typeof payload.expiresAt === "number"
      && payload.expiresAt > now
      && payload.expiresAt - payload.issuedAt <= PROOF_TTL_MS
      && typeof payload.nonce === "string"
      && /^[A-Za-z0-9_-]{20,30}$/.test(payload.nonce)
  } catch {
    return false
  }
}
