import { createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, diffieHellman, generateKeyPairSync, randomBytes } from "node:crypto";

/**
 * Sobre híbrido con ranura poscuántica honesta.
 *
 * Hoy: X25519 + SHA-256 del secreto compartido + AES-256-GCM, verificable
 * localmente. ML-KEM/ML-DSA no se fingen: aunque el runtime exponga el
 * algoritmo, este sobre no lo ejecuta, así que la ranura PQC permanece
 * `gated` y cualquier política que exija PQC falla cerrada en vez de degradar
 * en silencio.
 */
export function pqcAvailability(): { mlKem: boolean; mlDsa: boolean; blockedBy: string[] } {
  // Node expone algoritmos asimétricos vía generateKeyPairSync; probamos sin efectos.
  const probe = (name: string): boolean => {
    try { generateKeyPairSync(name as never); return true; } catch { return false; }
  };
  const mlKem = probe("ml-kem-768");
  const mlDsa = probe("ml-dsa-65");
  const blockedBy: string[] = [];
  if (!mlKem) blockedBy.push("ML-KEM no expuesto por el runtime actual");
  if (!mlDsa) blockedBy.push("ML-DSA no expuesto por el runtime actual");
  return { mlKem, mlDsa, blockedBy };
}

export interface HybridEnvelope {
  version: 1; kem: "x25519"; pqc: "gated" | "ml-kem-768";
  ephemeralPublicKey: string; iv: string; ciphertext: string; authTag: string;
}
export function hybridSeal(recipientPublicKeyPem: string, plaintext: string, opts: { requirePqc?: boolean } = {}): HybridEnvelope {
  const availability = pqcAvailability();
  if (opts.requirePqc) {
    // El runtime puede exponer ML-KEM, pero este sobre solo ejecuta X25519:
    // exigir PQC debe fallar cerrado hasta cablear el KEM real.
    const reason = availability.blockedBy.length > 0
      ? availability.blockedBy.join("; ")
      : "ML-KEM/ML-DSA expuestos por el runtime pero no cableados en este sobre";
    throw new Error(`PQC_REQUIRED_BUT_GATED: ${reason}`);
  }
  const ephemeral = generateKeyPairSync("x25519");
  const shared = diffieHellman({ privateKey: ephemeral.privateKey, publicKey: createPublicKey(recipientPublicKeyPem) });
  const key = createHash("sha256").update(shared).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    version: 1, kem: "x25519", pqc: "gated",
    ephemeralPublicKey: ephemeral.publicKey.export({ type: "spki", format: "pem" }).toString(),
    iv: iv.toString("base64url"), ciphertext: ciphertext.toString("base64url"),
    authTag: cipher.getAuthTag().toString("base64url"),
  };
}
export function hybridOpen(recipientPrivateKeyPem: string, envelope: HybridEnvelope): string {
  if (envelope.version !== 1 || envelope.kem !== "x25519") throw new Error("sobre no soportado");
  const shared = diffieHellman({
    privateKey: createPrivateKey(recipientPrivateKeyPem),
    publicKey: createPublicKey(envelope.ephemeralPublicKey),
  });
  const key = createHash("sha256").update(shared).digest();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.iv, "base64url"));
  decipher.setAuthTag(Buffer.from(envelope.authTag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
