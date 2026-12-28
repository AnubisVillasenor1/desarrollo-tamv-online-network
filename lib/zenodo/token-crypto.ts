import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const KEY_BYTES = 32
const IV_BYTES = 12
const TAG_BYTES = 16
const KEY_PATTERN = /^[a-f0-9]{64}$/iu
const TOKEN_PATTERN = /^[A-Za-z0-9._~+/-]{8,4096}={0,2}$/u

export type ZenodoTokenKeyResult = { readonly ok: true; readonly key: Buffer }
  | { readonly ok: false; readonly reason: "not_configured" | "invalid_key" }

export function loadZenodoTokenEncryptionKey(env: Readonly<Record<string, string | undefined>>): ZenodoTokenKeyResult {
  const raw = env.ZENODO_TOKEN_ENCRYPTION_KEY?.trim() ?? ""
  if (!raw) return { ok: false, reason: "not_configured" }
  let key: Buffer | null = null
  if (KEY_PATTERN.test(raw)) key = Buffer.from(raw, "hex")
  else if (/^[A-Za-z0-9_-]{43}$/u.test(raw)) {
    const decoded = Buffer.from(raw, "base64url")
    if (decoded.toString("base64url") === raw) key = decoded
  }
  return key?.length === KEY_BYTES ? { ok: true, key } : { ok: false, reason: "invalid_key" }
}

export function encryptZenodoToken(token: string, key: Buffer, userId: string, connectionId: string): string {
  if (key.length !== KEY_BYTES || !TOKEN_PATTERN.test(token) || !/^[A-Za-z0-9._:@-]{1,128}$/u.test(userId)
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(connectionId)) throw new TypeError("zenodo_token_context_invalid")
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  cipher.setAAD(Buffer.from(`TAMV-ZENODO-TOKEN-V1\0${userId}\0${connectionId}`, "utf8"))
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()])
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`
}

export function decryptZenodoToken(envelope: string, key: Buffer, userId: string, connectionId: string): string | null {
  if (key.length !== KEY_BYTES || !/^[A-Za-z0-9._:@-]{1,128}$/u.test(userId)
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu.test(connectionId)) return null
  const parts = envelope.split(".")
  if (parts.length !== 4 || parts[0] !== "v1") return null
  const [ivPart, tagPart, dataPart] = parts.slice(1)
  if (!/^[A-Za-z0-9_-]+$/u.test(ivPart) || !/^[A-Za-z0-9_-]+$/u.test(tagPart) || !/^[A-Za-z0-9_-]+$/u.test(dataPart)) return null
  const iv = Buffer.from(ivPart, "base64url")
  const tag = Buffer.from(tagPart, "base64url")
  const data = Buffer.from(dataPart, "base64url")
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES || data.length === 0) return null
  // Reject non-canonical base64url aliases: a trailing character edit can decode
  // to the same bytes, so accept only the single canonical encoding per value.
  if (iv.toString("base64url") !== ivPart || tag.toString("base64url") !== tagPart || data.toString("base64url") !== dataPart) return null
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv)
    decipher.setAAD(Buffer.from(`TAMV-ZENODO-TOKEN-V1\0${userId}\0${connectionId}`, "utf8"))
    decipher.setAuthTag(tag)
    const value = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")
    return TOKEN_PATTERN.test(value) ? value : null
  } catch {
    return null
  }
}
