import { createHash } from "node:crypto";
import { TamvError } from "./errors.js";

export type ImageMime = "image/png" | "image/jpeg" | "image/webp";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

export function sniffImage(b: Uint8Array): ImageMime | null {
  if (b.length >= 24 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)) return "image/png";
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 16 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Comprueba firma, tipo declarado y tamaño. No decodifica ni interpreta la imagen. */
export function validateImage(bytes: Uint8Array, declared: ImageMime): { mimeType: ImageMime; sha256: string } {
  if (bytes.length === 0) throw new TamvError("IMAGE_EMPTY", "imagen vacía");
  if (bytes.length > MAX_IMAGE_BYTES) throw new TamvError("IMAGE_TOO_LARGE", `más de ${MAX_IMAGE_BYTES} bytes`);
  const actual = sniffImage(bytes);
  if (actual !== declared) throw new TamvError("IMAGE_TYPE_MISMATCH", `declarado ${declared}, detectado ${actual ?? "desconocido"}`);
  return { mimeType: actual, sha256: createHash("sha256").update(bytes).digest("hex") };
}
