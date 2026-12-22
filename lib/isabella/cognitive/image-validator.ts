import { createHash } from "node:crypto";

export type AllowedImageMime = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

export interface ImageValidationOk {
  ok: true;
  mime: AllowedImageMime;
  sizeBytes: number;
  sha256: string;
  width: null; // no native decoder here; not claimed
  height: null;
}

export interface ImageValidationError {
  ok: false;
  code:
    | "IMAGE_INPUT_MISSING"
    | "IMAGE_BASE64_INVALID"
    | "IMAGE_TOO_LARGE"
    | "IMAGE_TOO_SMALL"
    | "IMAGE_MIME_NOT_ALLOWED"
    | "IMAGE_SIGNATURE_MISMATCH";
  message: string;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB hard limit
const MIN_IMAGE_BYTES = 16;

const SIGNATURES: Array<{ mime: AllowedImageMime; check: (b: Uint8Array) => boolean }> = [
  { mime: "image/png", check: (b) => b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a },
  { mime: "image/jpeg", check: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/gif", check: (b) => b.length >= 6 && (String.fromCharCode(...b.slice(0, 6)) === "GIF87a" || String.fromCharCode(...b.slice(0, 6)) === "GIF89a") },
  { mime: "image/webp", check: (b) => b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" },
];

function decodeBase64(value: string): Uint8Array | null {
  const trimmed = value.trim();
  const m = trimmed.match(/^data:([a-z0-9/+.-]+);base64,(.+)$/i);
  const raw = (m ? m[2] : trimmed).replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return null;
  try {
    const buf = Buffer.from(raw, "base64");
    if (buf.length === 0) return null;
    // round-trip sanity check to reject malformed base64
    const re = buf.toString("base64").replace(/=+$/, "");
    const norm = raw.replace(/=+$/, "");
    if (re !== norm) return null;
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

export function detectImageMime(bytes: Uint8Array): AllowedImageMime | null {
  for (const sig of SIGNATURES) {
    if (sig.check(bytes)) return sig.mime;
  }
  return null;
}

export function validateImage(input: { bytes?: Uint8Array; base64?: string; declaredMime?: AllowedImageMime; maxBytes?: number }): ImageValidationOk | ImageValidationError {
  const maxBytes = typeof input.maxBytes === "number" && input.maxBytes > 0 ? Math.min(input.maxBytes, MAX_IMAGE_BYTES) : MAX_IMAGE_BYTES;
  let bytes: Uint8Array | null = null;
  if (input.bytes instanceof Uint8Array) {
    bytes = input.bytes;
  } else if (typeof input.base64 === "string" && input.base64.trim()) {
    bytes = decodeBase64(input.base64);
    if (!bytes) return { ok: false, code: "IMAGE_BASE64_INVALID", message: "Invalid base64 image payload." };
  }
  if (!bytes) return { ok: false, code: "IMAGE_INPUT_MISSING", message: "Image bytes are required." };
  if (bytes.byteLength < MIN_IMAGE_BYTES) return { ok: false, code: "IMAGE_TOO_SMALL", message: "Image payload is too small to be valid." };
  if (bytes.byteLength > maxBytes) return { ok: false, code: "IMAGE_TOO_LARGE", message: `Image exceeds max size (${maxBytes} bytes).` };

  const detected = detectImageMime(bytes);
  if (!detected) return { ok: false, code: "IMAGE_MIME_NOT_ALLOWED", message: "Unsupported or unrecognized image signature." };
  if (input.declaredMime && input.declaredMime !== detected) {
    return { ok: false, code: "IMAGE_SIGNATURE_MISMATCH", message: `Declared MIME ${input.declaredMime} does not match detected signature ${detected}.` };
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return { ok: true, mime: detected, sizeBytes: bytes.byteLength, sha256, width: null, height: null };
}
