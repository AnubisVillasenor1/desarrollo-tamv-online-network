import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign,
  verify,
  webcrypto,
} from "node:crypto";

/**
 * Sobre híbrido y firma híbrida con criptografía poscuántica real.
 *
 * - KEM híbrido v2: X25519 + ML-KEM-768 (FIPS 203) con KDF HKDF-SHA256 sobre
 *   ambos secretos y AES-256-GCM con AAD que liga la cabecera al texto cifrado
 *   (evita degradar a un solo KEM sin detectarlo).
 * - Firma híbrida: Ed25519 + ML-DSA-65 (FIPS 204); la verificación exige que
 *   ambas firmas sean válidas.
 * - ML-KEM y ML-DSA se ejecutan con `node:crypto` / WebCrypto nativos. Si el
 *   runtime no los expone, las funciones v2 fallan cerradas con
 *   `PQC_NOT_AVAILABLE` en lugar de degradar en silencio al esquema clásico.
 * - La versión v1 (X25519 + AES-256-GCM) sigue disponible para sobre
 *   interoperable con datos anteriores.
 */

interface SubtleWithPqc extends SubtleCrypto {
  encapsulateBits(algorithm: string, key: CryptoKey): Promise<{ sharedKey: ArrayBuffer; ciphertext: ArrayBuffer }>;
  decapsulateBits(algorithm: string, key: CryptoKey, ciphertext: ArrayBuffer | Uint8Array): Promise<ArrayBuffer>;
}

const subtlePqc = webcrypto.subtle as SubtleWithPqc;
const ML_KEM = "ML-KEM-768";
const ML_KEM_CIPHERTEXT_BYTES = 1088;
const ML_KEM_SHARED_BYTES = 32;
const ML_DSA_SIGNATURE_BYTES = 3309;
const ED25519_SIGNATURE_BYTES = 64;

function probeAlgorithm(name: string): boolean {
  try {
    generateKeyPairSync(name as never);
    return true;
  } catch {
    return false;
  }
}

export function pqcAvailability(): { mlKem: boolean; mlDsa: boolean; blockedBy: string[] } {
  const mlKem = probeAlgorithm("ml-kem-768");
  const mlDsa = probeAlgorithm("ml-dsa-65");
  const blockedBy: string[] = [];
  if (!mlKem) blockedBy.push("ML-KEM-768 no expuesto por el runtime actual");
  if (!mlDsa) blockedBy.push("ML-DSA-65 no expuesto por el runtime actual");
  return { mlKem, mlDsa, blockedBy };
}

export interface HybridEnvelope {
  version: 1;
  kem: "x25519";
  pqc: "gated" | "ml-kem-768";
  ephemeralPublicKey: string;
  iv: string;
  ciphertext: string;
  authTag: string;
}

export function hybridSeal(recipientPublicKeyPem: string, plaintext: string, opts: { requirePqc?: boolean } = {}): HybridEnvelope {
  if (opts.requirePqc) {
    throw new Error(
      "PQC_REQUIRED_BUT_GATED: este sobre v1 solo ejecuta X25519; usa hybridSealV2 con claves híbridas (X25519 + ML-KEM-768)",
    );
  }
  const ephemeral = generateKeyPairSync("x25519");
  const shared = diffieHellman({ privateKey: ephemeral.privateKey, publicKey: createPublicKey(recipientPublicKeyPem) });
  const key = createHash("sha256").update(shared).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    version: 1,
    kem: "x25519",
    pqc: "gated",
    ephemeralPublicKey: ephemeral.publicKey.export({ type: "spki", format: "pem" }).toString(),
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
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

export interface HybridKemPublicKeys {
  /** X25519 en PEM SPKI. */
  x25519: string;
  /** ML-KEM-768 en DER SPKI codificado base64url. */
  mlKem768: string;
}

export interface HybridKemPrivateKeys {
  /** X25519 en PEM PKCS8. */
  x25519: string;
  /** ML-KEM-768 en DER PKCS8 codificado base64url. */
  mlKem768: string;
}

export interface HybridEnvelopeV2 {
  version: 2;
  kem: "x25519";
  pqc: "ml-kem-768";
  ephemeralPublicKey: string;
  mlKemCiphertext: string;
  iv: string;
  ciphertext: string;
  authTag: string;
}

export function generateHybridKemKeyPair(): { publicKey: HybridKemPublicKeys; privateKey: HybridKemPrivateKeys } {
  const availability = pqcAvailability();
  if (!availability.mlKem) throw new Error(`PQC_NOT_AVAILABLE: ${availability.blockedBy.join("; ")}`);
  const classic = generateKeyPairSync("x25519");
  const pqc = generateKeyPairSync("ml-kem-768");
  return {
    publicKey: {
      x25519: classic.publicKey.export({ type: "spki", format: "pem" }).toString(),
      mlKem768: Buffer.from(pqc.publicKey.export({ format: "der", type: "spki" })).toString("base64url"),
    },
    privateKey: {
      x25519: classic.privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      mlKem768: Buffer.from(pqc.privateKey.export({ format: "der", type: "pkcs8" })).toString("base64url"),
    },
  };
}

function hybridHeaderAad(envelope: Omit<HybridEnvelopeV2, "iv" | "ciphertext" | "authTag">): Buffer {
  return Buffer.from(
    JSON.stringify(["tamv-hybrid-v2", envelope.kem, envelope.pqc, envelope.ephemeralPublicKey, envelope.mlKemCiphertext]),
    "utf8",
  );
}

function deriveHybridKey(sharedX25519: Buffer, sharedMlKem: Buffer, envelope: Omit<HybridEnvelopeV2, "iv" | "ciphertext" | "authTag">): Buffer {
  const ikm = Buffer.concat([sharedX25519, sharedMlKem]);
  const salt = createHash("sha256").update(hybridHeaderAad(envelope)).digest();
  const info = Buffer.from("tamv-hybrid-kem-v2 aes-256-gcm", "utf8");
  return Buffer.from(hkdfSync("sha256", ikm, salt, info, 32));
}

export async function hybridSealV2(recipient: HybridKemPublicKeys, plaintext: string): Promise<HybridEnvelopeV2> {
  const availability = pqcAvailability();
  if (!availability.mlKem) throw new Error(`PQC_NOT_AVAILABLE: ${availability.blockedBy.join("; ")}`);
  const ephemeral = generateKeyPairSync("x25519");
  const sharedX25519 = diffieHellman({
    privateKey: ephemeral.privateKey,
    publicKey: createPublicKey(recipient.x25519),
  });
  const mlKemPublic = await subtlePqc.importKey(
    "spki",
    Buffer.from(recipient.mlKem768, "base64url"),
    ML_KEM,
    false,
    ["encapsulateBits"] as unknown as KeyUsage[],
  );
  const encapsulated = await subtlePqc.encapsulateBits(ML_KEM, mlKemPublic);
  const mlKemCiphertext = Buffer.from(encapsulated.ciphertext);
  if (mlKemCiphertext.length !== ML_KEM_CIPHERTEXT_BYTES) {
    throw new Error("ML-KEM-768 devolvió un texto cifrado con longitud inesperada");
  }
  const header = {
    version: 2 as const,
    kem: "x25519" as const,
    pqc: "ml-kem-768" as const,
    ephemeralPublicKey: ephemeral.publicKey.export({ type: "spki", format: "pem" }).toString(),
    mlKemCiphertext: mlKemCiphertext.toString("base64url"),
  };
  const key = deriveHybridKey(sharedX25519, Buffer.from(encapsulated.sharedKey), header);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(hybridHeaderAad(header));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    ...header,
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
    authTag: cipher.getAuthTag().toString("base64url"),
  };
}

export async function hybridOpenV2(recipient: HybridKemPrivateKeys, envelope: HybridEnvelopeV2): Promise<string> {
  const availability = pqcAvailability();
  if (!availability.mlKem) throw new Error(`PQC_NOT_AVAILABLE: ${availability.blockedBy.join("; ")}`);
  if (envelope.version !== 2 || envelope.kem !== "x25519" || envelope.pqc !== "ml-kem-768") {
    throw new Error("PQC_DOWNGRADE_REJECTED: el sobre no es híbrido X25519+ML-KEM-768 v2");
  }
  const mlKemCiphertext = Buffer.from(envelope.mlKemCiphertext, "base64url");
  if (mlKemCiphertext.length !== ML_KEM_CIPHERTEXT_BYTES) throw new Error("texto cifrado ML-KEM-768 inválido");
  const header = {
    version: 2 as const,
    kem: "x25519" as const,
    pqc: "ml-kem-768" as const,
    ephemeralPublicKey: envelope.ephemeralPublicKey,
    mlKemCiphertext: envelope.mlKemCiphertext,
  };
  const sharedX25519 = diffieHellman({
    privateKey: createPrivateKey(recipient.x25519),
    publicKey: createPublicKey(envelope.ephemeralPublicKey),
  });
  const mlKemPrivate = await subtlePqc.importKey(
    "pkcs8",
    Buffer.from(recipient.mlKem768, "base64url"),
    ML_KEM,
    false,
    ["decapsulateBits"] as unknown as KeyUsage[],
  );
  const sharedMlKem = Buffer.from(await subtlePqc.decapsulateBits(ML_KEM, mlKemPrivate, mlKemCiphertext));
  if (sharedMlKem.length !== ML_KEM_SHARED_BYTES) throw new Error("secreto ML-KEM-768 inválido");
  const key = deriveHybridKey(sharedX25519, sharedMlKem, header);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.iv, "base64url"));
  decipher.setAAD(hybridHeaderAad(header));
  decipher.setAuthTag(Buffer.from(envelope.authTag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64url")), decipher.final()]).toString("utf8");
}

export interface HybridSigningPublicKeys {
  ed25519: string;
  mlDsa65: string;
}

export interface HybridSigningPrivateKeys {
  ed25519: string;
  mlDsa65: string;
}

export interface HybridSignature {
  version: 1;
  alg: "ed25519+ml-dsa-65";
  ed25519: string;
  mlDsa65: string;
}

export function generateHybridSigningKeyPair(): { publicKey: HybridSigningPublicKeys; privateKey: HybridSigningPrivateKeys } {
  const availability = pqcAvailability();
  if (!availability.mlDsa) throw new Error(`PQC_NOT_AVAILABLE: ${availability.blockedBy.join("; ")}`);
  const classic = generateKeyPairSync("ed25519");
  const pqc = generateKeyPairSync("ml-dsa-65");
  return {
    publicKey: {
      ed25519: classic.publicKey.export({ type: "spki", format: "pem" }).toString(),
      mlDsa65: Buffer.from(pqc.publicKey.export({ format: "der", type: "spki" })).toString("base64url"),
    },
    privateKey: {
      ed25519: classic.privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      mlDsa65: Buffer.from(pqc.privateKey.export({ format: "der", type: "pkcs8" })).toString("base64url"),
    },
  };
}

export function hybridSign(keys: HybridSigningPrivateKeys, message: string | Uint8Array): HybridSignature {
  const availability = pqcAvailability();
  if (!availability.mlDsa) throw new Error(`PQC_NOT_AVAILABLE: ${availability.blockedBy.join("; ")}`);
  const data = typeof message === "string" ? Buffer.from(message, "utf8") : Buffer.from(message);
  const classicKey = createPrivateKey(keys.ed25519);
  const pqcKey = createPrivateKey({
    key: Buffer.from(keys.mlDsa65, "base64url"),
    format: "der",
    type: "pkcs8",
  });
  const ed25519 = sign(null, data, classicKey);
  const mlDsa65 = sign(null, data, pqcKey);
  return {
    version: 1,
    alg: "ed25519+ml-dsa-65",
    ed25519: ed25519.toString("base64url"),
    mlDsa65: mlDsa65.toString("base64url"),
  };
}

export function hybridVerify(
  keys: HybridSigningPublicKeys,
  message: string | Uint8Array,
  signature: HybridSignature,
): { valid: boolean; ed25519: boolean; mlDsa65: boolean } {
  if (signature?.version !== 1 || signature.alg !== "ed25519+ml-dsa-65") {
    return { valid: false, ed25519: false, mlDsa65: false };
  }
  const data = typeof message === "string" ? Buffer.from(message, "utf8") : Buffer.from(message);
  let ed25519 = false;
  let mlDsa65 = false;
  try {
    const edSig = Buffer.from(signature.ed25519, "base64url");
    ed25519 =
      edSig.length === ED25519_SIGNATURE_BYTES && verify(null, data, createPublicKey(keys.ed25519), edSig);
  } catch {
    ed25519 = false;
  }
  try {
    const pqcSig = Buffer.from(signature.mlDsa65, "base64url");
    const pqcKey = createPublicKey({
      key: Buffer.from(keys.mlDsa65, "base64url"),
      format: "der",
      type: "spki",
    });
    mlDsa65 = pqcSig.length === ML_DSA_SIGNATURE_BYTES && verify(null, data, pqcKey, pqcSig);
  } catch {
    mlDsa65 = false;
  }
  return { valid: ed25519 && mlDsa65, ed25519, mlDsa65 };
}

export function pqcCapabilities() {
  const availability = pqcAvailability();
  return {
    kem: availability.mlKem ? ("x25519+ml-kem-768" as const) : ("x25519" as const),
    signature: availability.mlDsa ? ("ed25519+ml-dsa-65" as const) : ("ed25519" as const),
    envelopeVersion: availability.mlKem ? (2 as const) : (1 as const),
    standards: ["FIPS 203 ML-KEM-768", "FIPS 204 ML-DSA-65"],
    available: availability.mlKem && availability.mlDsa,
    blockedBy: availability.blockedBy,
  };
}
