/**
 * Serialización canónica TOIP 0.2.
 *
 * Subconjunto compatible con RFC 8785 (JCS): claves ordenadas por unidades de
 * código UTF-16 (el orden nativo de `Array.prototype.sort`), sin espacios y sin
 * números de coma flotante. A diferencia de `lib/governance/canonical-json.ts`,
 * este serializador es estricto con el requisito R-02 del protocolo: cualquier
 * número que no sea entero seguro o cualquier valor no JSON se rechaza.
 */
import { ToipError } from "./errors.ts";

export const TOIP_PROTOCOL_VERSION = "0.2" as const;

function serialize(value: unknown, path: string, seen: Set<object>): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new ToipError(`TOIP prohibe números no finitos en ${path}`);
    }
    if (!Number.isInteger(value) || !Number.isSafeInteger(value)) {
      throw new ToipError(`TOIP prohibe números de coma flotante en datos canónicos (${path})`);
    }
    return String(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value !== "object") {
    throw new ToipError(`Tipo no serializable en ${path}: ${typeof value}`);
  }

  const object = value as object;
  if (seen.has(object)) throw new ToipError(`Referencia circular en ${path}`);
  seen.add(object);
  try {
    if (Array.isArray(object)) {
      const items: string[] = [];
      for (let index = 0; index < object.length; index += 1) {
        if (!(index in object)) {
          throw new ToipError(`Elemento indefinido en ${path}[${index}]`);
        }
        items.push(serialize(object[index], `${path}[${index}]`, seen));
      }
      return `[${items.join(",")}]`;
    }

    const prototype = Object.getPrototypeOf(object);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new ToipError(`Tipo no serializable en ${path}`);
    }
    const record = object as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    const parts: string[] = [];
    for (const key of keys) {
      const item = record[key];
      if (item === undefined) {
        throw new ToipError(`Propiedad indefinida en ${path}.${key}`);
      }
      parts.push(`${JSON.stringify(key)}:${serialize(item, `${path}.${key}`, seen)}`);
    }
    return `{${parts.join(",")}}`;
  } finally {
    seen.delete(object);
  }
}

export function canonicalJson(value: unknown): string {
  return serialize(value, "$", new Set());
}

export function canonicalBytes(value: unknown): Buffer {
  return Buffer.from(canonicalJson(value), "utf8");
}
