/**
 * Registro confiable de políticas MSR v2.
 *
 * El endpoint de emisión de recibos no confía en políticas ni claves enviadas
 * por el cliente. Este módulo carga desde un archivo propiedad del servidor un
 * registro versionado con el manifiesto de claves y las políticas firmadas.
 *
 * Garantías:
 *  - El digest de cada política se recalcula en el servidor y debe coincidir.
 *  - El registro se valida completo antes de usarse; un registro inválido se
 *    rechaza entero (fail-closed), no se usa parcialmente.
 *  - La resolución es por `policy_id` + versión exacta + digest. Cualquier
 *    ausencia, ambigüedad o discrepancia es un error de resolución.
 *  - La evaluación delega en `evaluatePolicy`, que ya aplica DEFAULT=DENY ante
 *    firma inválida, política ausente, caducidad, revocación o reglas.
 *
 * Límites honestos: el archivo se lee en cada petición (aproximación simple de
 * recarga); no hay almacén en base de datos, UI de administración, ni endpoint
 * de rotación. Esas piezas siguen siendo responsabilidad operativa.
 */
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { resolve } from "node:path";

import { isDigest } from "./canonical.ts";
import type { MsrKeyEntry, MsrKeyManifest } from "./crypto.ts";
import {
  evaluatePolicy,
  policyContentDigest,
  validatePolicy,
  type MsrPolicy,
  type PolicyAction,
  type PolicyEvaluation,
} from "./policy.ts";
import type { ReceiptState } from "./receipts.ts";

export const POLICY_REGISTRY_SCHEMA = "MSR-POLICY-REGISTRY-V2" as const;
export const MAX_REGISTRY_POLICIES = 256;
export const MAX_REGISTRY_KEYS = 256;
export const MAX_REGISTRY_BYTES = 2 * 1024 * 1024;

export interface TrustedPolicyRegistry {
  keys: MsrKeyManifest;
  policies: MsrPolicy[];
}

export type ParsePolicyRegistryResult =
  | { ok: true; registry: TrustedPolicyRegistry }
  | { ok: false; code: PolicyRegistryErrorCode; detail: string };

export type PolicyRegistryErrorCode =
  | "POLICY_REGISTRY_SCHEMA_INVALID"
  | "POLICY_REGISTRY_KEYS_INVALID"
  | "POLICY_REGISTRY_POLICIES_INVALID"
  | "POLICY_REGISTRY_DIGEST_MISMATCH"
  | "POLICY_REGISTRY_VERSION_CONFLICT"
  | "POLICY_REGISTRY_POLICY_INVALID"
  | "POLICY_REGISTRY_UNREADABLE"
  | "POLICY_REGISTRY_TOO_LARGE"
  | "POLICY_REGISTRY_INVALID_JSON";

export type LoadPolicyRegistryResult =
  | { configured: false; ok: true; registry: null }
  | { configured: true; ok: true; registry: TrustedPolicyRegistry }
  | { configured: true; ok: false; code: PolicyRegistryErrorCode; detail: string };

export interface PolicyReference {
  policy_id: string;
  policy_version: string;
  policy_digest: string;
}

export type PolicyResolution =
  | { ok: true; policy: MsrPolicy; evaluation: PolicyEvaluation }
  | {
      ok: false;
      code: "POLICY_NOT_FOUND" | "POLICY_VERSION_CONFLICT" | "POLICY_DIGEST_MISMATCH";
      detail: string;
    };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function parseKeys(value: unknown): { ok: true; keys: MsrKeyManifest } | { ok: false; detail: string } {
  if (!isPlainRecord(value) || !Array.isArray(value.keys)) {
    return { ok: false, detail: "keys debe ser un objeto con un arreglo keys." };
  }
  if (value.keys.length === 0 || value.keys.length > MAX_REGISTRY_KEYS) {
    return { ok: false, detail: `keys debe contener entre 1 y ${MAX_REGISTRY_KEYS} entradas.` };
  }
  const seen = new Set<string>();
  const keys: MsrKeyEntry[] = [];
  for (let index = 0; index < value.keys.length; index += 1) {
    const entry = value.keys[index];
    if (!isPlainRecord(entry)) return { ok: false, detail: `keys[${index}] debe ser un objeto.` };
    const keyId = entry.key_id;
    const algorithm = entry.algorithm;
    const publicKey = entry.public_key;
    const status = entry.status;
    if (typeof keyId !== "string" || keyId.trim().length === 0 || keyId.length > 128) {
      return { ok: false, detail: `keys[${index}].key_id es inválido.` };
    }
    if (seen.has(keyId)) return { ok: false, detail: `key_id duplicado: ${keyId}.` };
    if (typeof algorithm !== "string" || algorithm.trim().length === 0 || algorithm.length > 64) {
      return { ok: false, detail: `keys[${index}].algorithm es inválido.` };
    }
    if (typeof publicKey !== "string" || publicKey.trim().length === 0 || publicKey.length > 8192) {
      return { ok: false, detail: `keys[${index}].public_key es inválido.` };
    }
    if (status !== "active" && status !== "revoked" && status !== "expired" && status !== "pending") {
      return { ok: false, detail: `keys[${index}].status es inválido.` };
    }
    for (const field of ["valid_from", "valid_until", "revoked_at"] as const) {
      const raw = entry[field];
      if (raw !== undefined && (typeof raw !== "string" || !Number.isFinite(Date.parse(raw)))) {
        return { ok: false, detail: `keys[${index}].${field} no es una fecha válida.` };
      }
    }
    const key: MsrKeyEntry = {
      key_id: keyId,
      algorithm,
      public_key: publicKey,
      status,
    };
    if (typeof entry.valid_from === "string") key.valid_from = entry.valid_from;
    if (typeof entry.valid_until === "string") key.valid_until = entry.valid_until;
    if (typeof entry.revoked_at === "string") key.revoked_at = entry.revoked_at;
    if (typeof entry.custody_model === "string") key.custody_model = entry.custody_model;
    seen.add(keyId);
    keys.push(key);
  }
  return { ok: true, keys: { keys } };
}

function parsePolicies(value: unknown): ParsePolicyRegistryResult {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_REGISTRY_POLICIES) {
    return {
      ok: false,
      code: "POLICY_REGISTRY_POLICIES_INVALID",
      detail: `policies debe contener entre 1 y ${MAX_REGISTRY_POLICIES} entradas.`,
    };
  }
  const seen = new Set<string>();
  const policies: MsrPolicy[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const candidate = value[index];
    if (!isPlainRecord(candidate)) {
      return { ok: false, code: "POLICY_REGISTRY_POLICY_INVALID", detail: `policies[${index}] debe ser un objeto.` };
    }
    if (
      typeof candidate.policy_id !== "string" ||
      typeof candidate.version !== "string" ||
      typeof candidate.content_digest !== "string" ||
      !isDigest(candidate.content_digest)
    ) {
      return {
        ok: false,
        code: "POLICY_REGISTRY_POLICY_INVALID",
        detail: `policies[${index}] no declara policy_id, version y content_digest válidos.`,
      };
    }
    let computedDigest: string;
    try {
      computedDigest = policyContentDigest(candidate as unknown as MsrPolicy);
    } catch {
      return { ok: false, code: "POLICY_REGISTRY_DIGEST_MISMATCH", detail: `policies[${index}] no es canonicalizable.` };
    }
    if (computedDigest !== candidate.content_digest) {
      return {
        ok: false,
        code: "POLICY_REGISTRY_DIGEST_MISMATCH",
        detail: `policies[${index}].content_digest no corresponde al cuerpo de la política.`,
      };
    }
    let issues: string[];
    try {
      issues = validatePolicy(candidate as unknown as MsrPolicy);
    } catch {
      issues = ["POLICY_SHAPE_INVALID"];
    }
    if (issues.length > 0) {
      return {
        ok: false,
        code: "POLICY_REGISTRY_POLICY_INVALID",
        detail: `policies[${index}] es inválida: ${issues.join("; ")}.`,
      };
    }
    const key = `${candidate.policy_id}@${candidate.version}`;
    if (seen.has(key)) {
      return {
        ok: false,
        code: "POLICY_REGISTRY_VERSION_CONFLICT",
        detail: `policy_id y version duplicados: ${key}.`,
      };
    }
    seen.add(key);
    policies.push(candidate as unknown as MsrPolicy);
  }
  return { ok: true, registry: { keys: { keys: [] }, policies } };
}

/** Valida un registro completo en memoria. No toca disco ni red. */
export function parsePolicyRegistry(value: unknown): ParsePolicyRegistryResult {
  if (!isPlainRecord(value)) {
    return { ok: false, code: "POLICY_REGISTRY_SCHEMA_INVALID", detail: "El registro debe ser un objeto JSON." };
  }
  if (value.schema !== POLICY_REGISTRY_SCHEMA) {
    return {
      ok: false,
      code: "POLICY_REGISTRY_SCHEMA_INVALID",
      detail: `El registro debe declarar schema=${POLICY_REGISTRY_SCHEMA}.`,
    };
  }
  const parsedKeys = parseKeys(value.keys);
  if (!parsedKeys.ok) {
    return { ok: false, code: "POLICY_REGISTRY_KEYS_INVALID", detail: parsedKeys.detail };
  }
  const parsedPolicies = parsePolicies(value.policies);
  if (!parsedPolicies.ok) return parsedPolicies;
  return {
    ok: true,
    registry: { keys: parsedKeys.keys, policies: parsedPolicies.registry.policies },
  };
}

/**
 * Carga el registro desde `MSR_V2_POLICY_REGISTRY_FILE` si está configurado.
 * Devuelve `configured: false` cuando no hay ruta, para conservar el modo
 * fail-closed anterior (recibo en MANUAL_REVIEW sin afirmar evaluación).
 */
export function loadTrustedPolicyRegistry(
  env: Readonly<Record<string, string | undefined>>,
  options: { cwd?: string } = {},
): LoadPolicyRegistryResult {
  const configuredPath = env.MSR_V2_POLICY_REGISTRY_FILE?.trim();
  if (!configuredPath) return { configured: false, ok: true, registry: null };
  const filePath = resolve(options.cwd ?? process.cwd(), configuredPath);
  let text: string;
  let fd: number | null = null;
  try {
    // Un solo descriptor: se verifica y se lee el mismo archivo abierto,
    // sin ventana entre comprobación y lectura (TOCTOU).
    fd = openSync(/* turbopackIgnore: true */ filePath, "r");
    const stats = fstatSync(fd);
    if (!stats.isFile()) {
      return { configured: true, ok: false, code: "POLICY_REGISTRY_UNREADABLE", detail: "La ruta no es un archivo regular." };
    }
    if (stats.size > MAX_REGISTRY_BYTES) {
      return {
        configured: true,
        ok: false,
        code: "POLICY_REGISTRY_TOO_LARGE",
        detail: `El registro supera el límite de ${MAX_REGISTRY_BYTES} bytes.`,
      };
    }
    const buffer = Buffer.alloc(MAX_REGISTRY_BYTES + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const bytesRead = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset > MAX_REGISTRY_BYTES) {
      return {
        configured: true,
        ok: false,
        code: "POLICY_REGISTRY_TOO_LARGE",
        detail: `El registro supera el límite de ${MAX_REGISTRY_BYTES} bytes.`,
      };
    }
    text = buffer.subarray(0, offset).toString("utf8");
  } catch {
    return {
      configured: true,
      ok: false,
      code: "POLICY_REGISTRY_UNREADABLE",
      detail: "No se pudo leer el archivo del registro de políticas.",
    };
  } finally {
    if (fd !== null) closeSync(fd);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { configured: true, ok: false, code: "POLICY_REGISTRY_INVALID_JSON", detail: "El registro no contiene JSON válido." };
  }
  const result = parsePolicyRegistry(parsed);
  if (!result.ok) return { configured: true, ...result };
  return { configured: true, ok: true, registry: result.registry };
}

/**
 * Resuelve una política por identificador, versión y digest, y la evalúa con
 * el contexto de operación provisto. Cualquier discrepancia devuelve error de
 * resolución; nunca se evalúa una política distinta de la referenciada.
 */
export function resolvePolicyEvaluation(
  registry: TrustedPolicyRegistry,
  reference: PolicyReference,
  operation: Record<string, unknown>,
  now: Date,
): PolicyResolution {
  const matches = registry.policies.filter(
    (policy) => policy.policy_id === reference.policy_id && policy.version === reference.policy_version,
  );
  if (matches.length === 0) {
    return {
      ok: false,
      code: "POLICY_NOT_FOUND",
      detail: `No existe la política ${reference.policy_id}@${reference.policy_version} en el registro confiable.`,
    };
  }
  if (matches.length > 1) {
    return {
      ok: false,
      code: "POLICY_VERSION_CONFLICT",
      detail: `La política ${reference.policy_id}@${reference.policy_version} es ambigua en el registro.`,
    };
  }
  const policy = matches[0];
  if (policy.content_digest !== reference.policy_digest || policyContentDigest(policy) !== reference.policy_digest) {
    return {
      ok: false,
      code: "POLICY_DIGEST_MISMATCH",
      detail: "El digest de la política referenciada no coincide con el registro confiable.",
    };
  }
  const evaluation = evaluatePolicy(policy, operation, { now, keys: registry.keys });
  return { ok: true, policy, evaluation };
}

/** Traduce la acción del evaluador a un estado honesto del recibo. */
export function receiptStateForPolicyAction(action: PolicyAction): ReceiptState {
  if (action === "ALLOW") return "AUTHORIZED";
  if (action === "DENY") return "REJECTED";
  return "MANUAL_REVIEW";
}
