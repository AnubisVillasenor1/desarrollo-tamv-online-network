import {
  createHash,
  createPublicKey,
  sign as signMessage,
  verify as verifySignature,
} from "node:crypto";

const DOMAIN = "TAMV:FEDERATION-NODE:REQUEST:V1";
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function federationRequestSigningBytes(input) {
  const fields = [
    DOMAIN,
    String(input.method).toUpperCase(),
    input.path,
    input.timestamp,
    input.nonce,
    input.nodeId,
    input.bodySha256,
  ];
  return Buffer.from(fields.join("\n"), "utf8");
}

export function signFederationNodeRequest(input) {
  const bodySha256 = sha256(input.rawBody);
  const bytes = federationRequestSigningBytes({
    method: input.method,
    path: input.path,
    timestamp: input.timestamp,
    nonce: input.nonce,
    nodeId: input.nodeId,
    bodySha256,
  });
  return signMessage(null, bytes, input.privateKey).toString("base64url");
}

export function verifyFederationNodeRequest(input) {
  if (!Buffer.isBuffer(input.publicKey) || input.publicKey.byteLength !== 32) return false;
  if (typeof input.signature !== "string" || !/^[A-Za-z0-9_-]{86}$/u.test(input.signature)) return false;
  const signature = Buffer.from(input.signature, "base64url");
  if (signature.byteLength !== 64 || signature.toString("base64url") !== input.signature) return false;
  try {
    const publicKey = createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, input.publicKey]),
      format: "der",
      type: "spki",
    });
    const bytes = federationRequestSigningBytes({
      method: input.method,
      path: input.path,
      timestamp: input.timestamp,
      nonce: input.nonce,
      nodeId: input.nodeId,
      bodySha256: sha256(input.rawBody),
    });
    return verifySignature(null, bytes, publicKey, signature);
  } catch {
    return false;
  }
}
