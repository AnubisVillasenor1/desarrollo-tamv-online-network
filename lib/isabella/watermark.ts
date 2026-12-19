import { createPrivateKey, createPublicKey, sign as cryptoSign, verify as cryptoVerify } from "node:crypto";

import { canonicalJson, sha256Hex } from "./mlops-crypto.ts";

/**
 * ILWP — Isabella Latent Watermark Protocol.
 *
 * Dual-layer attestation for documents emitted by Isabella:
 *   1. An invisible zero-width Unicode watermark embedded in the text
 *      (0 → U+200B, 1 → U+200C, byte separator → U+200D).
 *   2. A signed receipt (SHA-256 of the clean document + Ed25519 signature)
 *      that can be checked against the MSR/BookPI evidence ledger.
 *
 * The watermark is invisible to a human reader and survives copy/paste of
 * the text. It is not a substitute for the external MSR receipt: a party
 * that strips zero-width characters removes the embedded layer, which is
 * exactly why the external receipt exists.
 */

export const ZERO_WIDTH_ZERO = "\u200B";
export const ZERO_WIDTH_ONE = "\u200C";
export const ZERO_WIDTH_SEPARATOR = "\u200D";
const ZERO_WIDTH_PATTERN = /[\u200B\u200C\u200D]/gu;
const HASH = /^[a-f0-9]{64}$/;

export interface WatermarkReceipt {
  issuer: string;
  docSha256: string;
  msrTxId: string;
  timestamp: string;
  ed25519Sig: string;
}

export type WatermarkVerdict =
  | "AUTHENTIC"
  | "TAMPERED"
  | "NOT_GENERATED_BY_ISABELLA"
  | "SIGNATURE_INVALID"
  | "WATERMARK_MALFORMED";

export interface WatermarkVerification {
  verdict: WatermarkVerdict;
  receipt: WatermarkReceipt | null;
  computedDocSha256: string | null;
  reason: string;
}

export function encodeZeroWidth(payload: string): string {
  const bytes = Buffer.from(payload, "utf8");
  let output = "";
  for (const byte of bytes) {
    for (let bit = 7; bit >= 0; bit -= 1) {
      output += (byte >> bit) & 1 ? ZERO_WIDTH_ONE : ZERO_WIDTH_ZERO;
    }
    output += ZERO_WIDTH_SEPARATOR;
  }
  return output;
}

export function decodeZeroWidth(text: string): string | null {
  const chars = text.match(ZERO_WIDTH_PATTERN);
  if (!chars || chars.length === 0) return null;
  const bytes: number[] = [];
  let current = 0;
  let bitCount = 0;
  for (const char of chars) {
    if (char === ZERO_WIDTH_SEPARATOR) {
      if (bitCount !== 8) return null;
      bytes.push(current);
      current = 0;
      bitCount = 0;
    } else {
      if (bitCount >= 8) return null;
      current = (current << 1) | (char === ZERO_WIDTH_ONE ? 1 : 0);
      bitCount += 1;
    }
  }
  if (bitCount !== 0 || bytes.length === 0) return null;
  return Buffer.from(bytes).toString("utf8");
}

export function stripZeroWidth(text: string): string {
  return text.replace(ZERO_WIDTH_PATTERN, "");
}

export function buildWatermarkReceipt(
  input: { documentText: string; msrTxId: string; timestamp?: string; issuer?: string },
  privateKeyPem: string,
): WatermarkReceipt {
  if (typeof input.documentText !== "string" || input.documentText.length === 0) {
    throw new TypeError("WATERMARK_DOCUMENT_INVALID");
  }
  if (typeof input.msrTxId !== "string" || input.msrTxId.trim().length < 3 || input.msrTxId.length > 128) {
    throw new TypeError("WATERMARK_MSR_TX_ID_INVALID");
  }
  if (typeof privateKeyPem !== "string" || privateKeyPem.trim().length < 80) {
    throw new TypeError("WATERMARK_SIGNING_KEY_INVALID");
  }
  const timestamp = input.timestamp ?? new Date().toISOString();
  if (!Number.isFinite(Date.parse(timestamp))) throw new TypeError("WATERMARK_TIMESTAMP_INVALID");
  const issuer = input.issuer ?? "Isabella-F5-Sovereign-Core";
  const docSha256 = sha256Hex(input.documentText);
  const payload = canonicalJson({ schema: "tamv.isabella.watermark.v1", issuer, docSha256, msrTxId: input.msrTxId, timestamp });
  const ed25519Sig = cryptoSign(null, Buffer.from(payload, "utf8"), createPrivateKey(privateKeyPem)).toString("base64");
  return { issuer, docSha256, msrTxId: input.msrTxId, timestamp, ed25519Sig };
}

export function embedWatermark(documentText: string, receipt: WatermarkReceipt): string {
  return documentText + encodeZeroWidth(canonicalJson(receipt));
}

export function extractWatermark(documentText: string): WatermarkReceipt | null {
  const decoded = decodeZeroWidth(documentText);
  if (!decoded) return null;
  try {
    const parsed = JSON.parse(decoded) as Partial<WatermarkReceipt>;
    if (
      typeof parsed.issuer !== "string" ||
      typeof parsed.docSha256 !== "string" ||
      typeof parsed.msrTxId !== "string" ||
      typeof parsed.timestamp !== "string" ||
      typeof parsed.ed25519Sig !== "string"
    ) {
      return null;
    }
    return {
      issuer: parsed.issuer,
      docSha256: parsed.docSha256,
      msrTxId: parsed.msrTxId,
      timestamp: parsed.timestamp,
      ed25519Sig: parsed.ed25519Sig,
    };
  } catch {
    return null;
  }
}

export function verifyDocumentWatermark(documentText: string, trustedPublicKeyHex: string): WatermarkVerification {
  const receipt = extractWatermark(documentText);
  if (!receipt) {
    return {
      verdict: "NOT_GENERATED_BY_ISABELLA",
      receipt: null,
      computedDocSha256: null,
      reason: "No se encontró marca de agua ILWP en el documento.",
    };
  }
  if (!HASH.test(receipt.docSha256)) {
    return {
      verdict: "WATERMARK_MALFORMED",
      receipt,
      computedDocSha256: null,
      reason: "El recibo embebido no contiene un digest SHA-256 válido.",
    };
  }
  const computedDocSha256 = sha256Hex(stripZeroWidth(documentText));
  if (computedDocSha256 !== receipt.docSha256) {
    return {
      verdict: "TAMPERED",
      receipt,
      computedDocSha256,
      reason: "El digest SHA-256 del contenido no coincide con el recibo registrado.",
    };
  }
  if (!HASH.test(trustedPublicKeyHex)) {
    return {
      verdict: "SIGNATURE_INVALID",
      receipt,
      computedDocSha256,
      reason: "Clave pública de confianza no configurada.",
    };
  }
  const payload = canonicalJson({
    schema: "tamv.isabella.watermark.v1",
    issuer: receipt.issuer,
    docSha256: receipt.docSha256,
    msrTxId: receipt.msrTxId,
    timestamp: receipt.timestamp,
  });
  try {
    const publicKey = createPublicKey({
      key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(trustedPublicKeyHex, "hex")]),
      format: "der",
      type: "spki",
    });
    const signature = Buffer.from(receipt.ed25519Sig, "base64");
    if (signature.length !== 64 || signature.toString("base64") !== receipt.ed25519Sig) {
      return { verdict: "SIGNATURE_INVALID", receipt, computedDocSha256, reason: "Formato de firma Ed25519 inválido." };
    }
    const ok = cryptoVerify(null, Buffer.from(payload, "utf8"), publicKey, signature);
    if (!ok) {
      return { verdict: "SIGNATURE_INVALID", receipt, computedDocSha256, reason: "La firma Ed25519 del recibo no es válida." };
    }
  } catch {
    return { verdict: "SIGNATURE_INVALID", receipt, computedDocSha256, reason: "No se pudo verificar la firma Ed25519." };
  }
  return {
    verdict: "AUTHENTIC",
    receipt,
    computedDocSha256,
    reason: "Marca de agua ILWP y firma Ed25519 verificadas.",
  };
}
