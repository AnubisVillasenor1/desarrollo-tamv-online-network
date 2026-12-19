// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, sign as edSign, verify as edVerify, type KeyObject } from "node:crypto";
import { canonicalize, keyIdOf, sha256Hex } from "./aibom-generator.ts";

export type WatermarkClaims = {
  docId: string;
  modelId: string;
  modelVersion: string;
  territoryId: string;
  federation: string;
  nodeId: string;
  issuedAt: string;
  contentSha256: string;
  receiptHash: string;
  msrTransactionId: string;
};

export type WatermarkContext = Omit<WatermarkClaims, "contentSha256">;

export interface WatermarkVerification {
  readonly status: "VALID" | "TAMPERED" | "ABSENT" | "INVALID";
  readonly claims: WatermarkClaims | null;
  readonly reasons: readonly string[];
  readonly copies: number;
}

const ZW = ["\u200B", "\u200C", "\u200D", "\u2060"] as const;
const ZW_INDEX: Readonly<Record<string, number>> = { "\u200B": 0, "\u200C": 1, "\u200D": 2, "\u2060": 3 };
const START = "\u2063\u2063";
const END = "\u2064\u2064";
const BLOCK_RE = /\u2063\u2063([\u200B\u200C\u200D\u2060]+)\u2064\u2064/g;
const VERSION = 1;

export function stripWatermarks(text: string): string {
  return text.replace(BLOCK_RE, "");
}

function bytesToZw(b: Uint8Array): string {
  let s = "";
  for (const byte of b) {
    s += ZW[(byte >> 6) & 3] as string;
    s += ZW[(byte >> 4) & 3] as string;
    s += ZW[(byte >> 2) & 3] as string;
    s += ZW[byte & 3] as string;
  }
  return s;
}

function zwToBytes(s: string): Buffer | null {
  if (s.length === 0 || s.length % 4 !== 0) return null;
  const out = Buffer.alloc(s.length / 4);
  for (let i = 0; i < out.length; i++) {
    let v = 0;
    for (let k = 0; k < 4; k++) {
      const idx = ZW_INDEX[s.charAt(i * 4 + k)];
      if (idx === undefined) return null;
      v = (v << 2) | idx;
    }
    out[i] = v;
  }
  return out;
}

function deriveKey(master: Buffer): Buffer {
  if (master.length < 32) throw new RangeError("masterSecret debe tener al menos 32 bytes");
  return Buffer.from(hkdfSync("sha256", master, Buffer.from("tamv-isabella-watermark-salt"), Buffer.from("isabella-watermark-v1"), 32));
}

function seal(plain: Buffer, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from([VERSION]));
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, c.getAuthTag(), ct]);
}

function open(blob: Buffer, key: Buffer): Buffer | null {
  if (blob.length < 30 || blob[0] !== VERSION) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", key, blob.subarray(1, 13));
    d.setAAD(Buffer.from([VERSION]));
    d.setAuthTag(blob.subarray(13, 29));
    return Buffer.concat([d.update(blob.subarray(29)), d.final()]);
  } catch {
    return null;
  }
}

export function embedWatermark(
  text: string,
  ctx: WatermarkContext,
  keys: { readonly masterSecret: Buffer; readonly signer: KeyObject; readonly signerPublic: KeyObject },
): { text: string; claims: WatermarkClaims } {
  if (text.length === 0) throw new RangeError("documento vacío");
  const clean = stripWatermarks(text);
  const claims: WatermarkClaims = { ...ctx, contentSha256: sha256Hex(clean) };
  const signature = edSign(null, Buffer.from(canonicalize(claims), "utf8"), keys.signer).toString("base64");
  const plain = Buffer.from(canonicalize({ claims, signature, signerKeyId: keyIdOf(keys.signerPublic) }), "utf8");
  const mark = START + bytesToZw(seal(plain, deriveKey(keys.masterSecret))) + END;
  const idx = clean.search(/\s/);
  const pos = idx <= 0 ? clean.length : idx;
  return { text: clean.slice(0, pos) + mark + clean.slice(pos) + mark, claims };
}

function parseEnvelope(plain: Buffer): { claims: WatermarkClaims; signature: string; signerKeyId: string } | null {
  try {
    const o = JSON.parse(plain.toString("utf8")) as Record<string, unknown>;
    const c = o["claims"] as Record<string, unknown> | undefined;
    if (!c || typeof o["signature"] !== "string" || typeof o["signerKeyId"] !== "string") return null;
    const keys: (keyof WatermarkClaims)[] = ["docId", "modelId", "modelVersion", "territoryId", "federation", "nodeId", "issuedAt", "contentSha256", "receiptHash", "msrTransactionId"];
    for (const k of keys) if (typeof c[k] !== "string") return null;
    return { claims: c as unknown as WatermarkClaims, signature: o["signature"], signerKeyId: o["signerKeyId"] };
  } catch {
    return null;
  }
}

export function verifyWatermark(
  text: string,
  keys: { readonly masterSecret: Buffer; readonly trustedKeys: ReadonlyMap<string, KeyObject> },
): WatermarkVerification {
  const blocks = [...text.matchAll(BLOCK_RE)];
  if (blocks.length === 0) return { status: "ABSENT", claims: null, reasons: ["WATERMARK_ABSENT"], copies: 0 };
  const actual = sha256Hex(stripWatermarks(text));
  const key = deriveKey(keys.masterSecret);
  const reasons: string[] = [];
  let tamperedClaims: WatermarkClaims | null = null;

  for (const m of blocks) {
    const bytes = zwToBytes(m[1] as string);
    const plain = bytes ? open(bytes, key) : null;
    if (!plain) { reasons.push("WATERMARK_DECRYPT_FAILED"); continue; }
    const env = parseEnvelope(plain);
    if (!env) { reasons.push("WATERMARK_ENVELOPE_MALFORMED"); continue; }
    const pub = keys.trustedKeys.get(env.signerKeyId);
    if (!pub) { reasons.push("WATERMARK_SIGNER_UNTRUSTED"); continue; }
    const sig = Buffer.from(env.signature, "base64");
    if (sig.length !== 64 || !edVerify(null, Buffer.from(canonicalize(env.claims), "utf8"), pub, sig)) {
      reasons.push("WATERMARK_SIGNATURE_INVALID");
      continue;
    }
    if (env.claims.contentSha256 !== actual) { tamperedClaims = env.claims; reasons.push("WATERMARK_CONTENT_MODIFIED"); continue; }
    return { status: "VALID", claims: env.claims, reasons: [], copies: blocks.length };
  }
  return tamperedClaims
    ? { status: "TAMPERED", claims: tamperedClaims, reasons, copies: blocks.length }
    : { status: "INVALID", claims: null, reasons, copies: blocks.length };
}
