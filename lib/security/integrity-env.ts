/**
 * Server-side env accessors for TAMV hybrid integrity envelope.
 * Keys are optional: when absent, the system falls back to digest-only integrity.
 * Never expose these values to client code.
 */

export function getIntegrityPrivateKeyPem(): string | null {
  const v = process.env.TAMV_INTEGRITY_SIGNING_PRIVATE_KEY_PEM;
  if (!v || !v.trim()) return null;
  return v.includes("\\n") ? v.replace(/\\n/g, "\n") : v;
}

export function getIntegrityPublicKeyPem(): string | null {
  const v = process.env.TAMV_INTEGRITY_SIGNING_PUBLIC_KEY_PEM;
  if (!v || !v.trim()) return null;
  return v.includes("\\n") ? v.replace(/\\n/g, "\n") : v;
}

export function getIntegrityKeyId(): string | null {
  const v = process.env.TAMV_INTEGRITY_KEY_ID;
  return v && v.trim() ? v.trim() : null;
}

export function getPayloadEncryptionSecret(): string | null {
  const v = process.env.TAMV_PAYLOAD_ENCRYPTION_SECRET;
  return v && v.trim() ? v.trim() : null;
}
