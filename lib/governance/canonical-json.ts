import { createHash } from "node:crypto";

/**
 * JSON canónico determinista (claves ordenadas, sin espacios).
 * Rechaza valores no finitos y tipos no serializables: fail-closed.
 * No usa reloj ni aleatoriedad; el llamador inyecta cualquier marca temporal.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("canonicalJson: número no finito");
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    const parts: string[] = [];
    for (const key of keys) {
      const item = record[key];
      if (item === undefined) continue;
      parts.push(`${JSON.stringify(key)}:${canonicalJson(item)}`);
    }
    return `{${parts.join(",")}}`;
  }
  throw new Error(`canonicalJson: tipo no soportado ${typeof value}`);
}

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function canonicalDigest(domain: string, value: unknown): string {
  if (typeof domain !== "string" || domain.trim().length === 0) {
    throw new Error("canonicalDigest: dominio obligatorio");
  }
  return `sha256:${sha256Hex(canonicalJson({ domain, value }))}`;
}

/** Guardas numéricas compartidas: NaN/Infinity nunca pasan. */
export function requireFinite(name: string, value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${name}: debe ser un número finito`);
  }
  return value;
}

export function requireRange(
  name: string,
  value: unknown,
  min: number,
  max: number,
): number {
  const n = requireFinite(name, value);
  if (n < min || n > max) throw new Error(`${name}: fuera de rango [${min}, ${max}]`);
  return n;
}

export function requireIntRange(
  name: string,
  value: unknown,
  min: number,
  max: number,
): number {
  const n = requireRange(name, value, min, max);
  if (!Number.isInteger(n)) throw new Error(`${name}: debe ser entero`);
  return n;
}

export function requireString(name: string, value: unknown, maxLength = 512): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${name}: cadena no vacía obligatoria`);
  }
  if (value.length > maxLength) throw new Error(`${name}: excede ${maxLength} caracteres`);
  return value;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireRecord(name: string, value: unknown): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${name}: objeto obligatorio`);
  return value;
}

export const SHA256_HEX = /^[0-9a-f]{64}$/u;

export function requireSha256Hex(name: string, value: unknown): string {
  if (typeof value !== "string" || !SHA256_HEX.test(value)) {
    throw new Error(`${name}: SHA-256 hex de 64 caracteres obligatorio`);
  }
  return value;
}
