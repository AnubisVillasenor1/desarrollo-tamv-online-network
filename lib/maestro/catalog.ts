/**
 * Canonical catalog and safe primitives for the Manual Maestro governed-skill
 * control framework (tamv.maestro.controls/v1).
 *
 * Pure, deterministic and fail-closed: no network, no clock, no persistence and
 * no authority grant. All 540 improvements from the supplied Manual Maestro are
 * represented with their original statement and acceptance criterion.
 */

import { createHash } from "node:crypto";

export const MAESTRO_SCHEMA = "tamv.maestro.controls/v1" as const;
export const MAESTRO_SKILL_RESULT_SCHEMA = "tamv.maestro.skill-result/v1" as const;
export const MAESTRO_BOOKPI_SCHEMA = "tamv.maestro.bookpi.event/v1" as const;
export const MAESTRO_RUNTIME_VERSION = "1.0.0" as const;
export const MAESTRO_CROWN_VERSION = "TAMV-CROWN-V2-6F" as const;

export const MAESTRO_ENFORCEMENTS = [
  "capability",
  "manifest",
  "integrity",
  "signature",
  "secret_boundary",
  "budget",
  "isolation",
  "determinism",
  "resilience",
  "evidence",
] as const;
export type MaestroEnforcement = (typeof MAESTRO_ENFORCEMENTS)[number];

export type MaestroLayer = "P0" | "P1" | "P2";
export type MaestroRisk = "low" | "medium" | "high";
export type MaestroStatus = "evaluated" | "denied" | "escalated" | "unavailable";
export type MaestroDecision = "ALLOW" | "DENY" | "ESCALATE";

export interface MaestroImprovement {
  id: string;
  layer: MaestroLayer;
  priority: "P0" | "P1" | "P2";
  statement: string;
  criterion: string;
}

export interface MaestroControl {
  controlId: string;
  domainCode: string;
  federation: string;
  theme: string;
  slug: string;
  enforcement: MaestroEnforcement;
  risk: MaestroRisk;
  approvalRequired: boolean;
  capability: string;
  items: [MaestroImprovement, MaestroImprovement, MaestroImprovement];
}

export interface MaestroDomain {
  code: string;
  federation: string;
  name: string;
  controls: number;
}

export interface MaestroCatalog {
  schema: typeof MAESTRO_SCHEMA;
  version: string;
  source: string;
  runtime: string;
  counts: { domains: number; controls: number; improvements: number };
  evidenceContract: {
    schema: typeof MAESTRO_BOOKPI_SCHEMA;
    resultSchema: typeof MAESTRO_SKILL_RESULT_SCHEMA;
    crownVersion: typeof MAESTRO_CROWN_VERSION;
    grantsAuthority: false;
    operationalVerification: "UNVERIFIED";
    localVerification: "AUTOMATED_TESTED";
  };
  domains: MaestroDomain[];
  controls: MaestroControl[];
}

export class MaestroCatalogError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "MaestroCatalogError";
  }
}

const ID = /^IT-SK-\d{3}$/u;
const CONTROL_ID = /^MC-\d{3}$/u;
const DOMAIN_CODE = /^D\d{2}$/u;
const CAPABILITY = /^maestro:d\d{2}:[a-z0-9-]{3,80}$/u;
const SEMVER = /^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]{1,40})?$/u;
const CANONICAL_UTC_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/u;
const SAFE_LABEL = /^[A-Za-z0-9 _.:@/()-]{1,160}$/u;
const SHA256 = /^sha256:[a-f0-9]{64}$/u;

/** Conservative secret patterns; matches never echo the detected value. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /\bhf_[A-Za-z0-9]{20,}\b/u,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/u,
  /\bsk-[A-Za-z0-9_-]{20,}\b/u,
  /\bAKIA[0-9A-Z]{16}\b/u,
  /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/u,
  /\bBearer\s+[A-Za-z0-9._~+/-]{20,}={0,2}/iu,
  /\b(?:token|password|secret|api[_-]?key)\s*[:=]\s*[A-Za-z0-9._~+/-]{12,}/iu,
];

export function sha256Hex(value: string | Buffer): string {
  return createHash("sha256").update(value).digest("hex");
}

export function sha256Digest(value: string | Buffer): string {
  return `sha256:${sha256Hex(value)}`;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "boolean" || typeof value === "number") {
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new MaestroCatalogError("MAESTRO_CANONICAL_INVALID", "Número no finito.");
    }
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  throw new MaestroCatalogError("MAESTRO_CANONICAL_INVALID", "Valor no serializable.");
}

/**
 * Safe canonicalizer for untrusted input. It reads own data descriptors only,
 * so hostile toJSON methods, getters, functions, symbols, BigInts and cyclic
 * references are rejected before any serialization happens (Anexo C: T03).
 */
export function safeCanonicalize(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > 10 || ++budget.nodes > 4000) {
    throw new MaestroCatalogError("MAESTRO_CANONICAL_BOUNDED", "Entrada demasiado profunda o extensa.");
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new MaestroCatalogError("MAESTRO_CANONICAL_INVALID", "Número no finito.");
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > 128) throw new MaestroCatalogError("MAESTRO_CANONICAL_BOUNDED", "Arreglo demasiado extenso.");
    return value.map((item) => safeCanonicalize(item, depth + 1, budget));
  }
  if (typeof value === "function") {
    throw new MaestroCatalogError("MAESTRO_HOSTILE_JSON", "Función no permitida en la entrada.");
  }
  if (typeof value !== "object") {
    throw new MaestroCatalogError("MAESTRO_CANONICAL_INVALID", "Tipo no permitido en la entrada.");
  }
  const source = value as Record<PropertyKey, unknown>;
  const keys = Reflect.ownKeys(source);
  if (keys.length > 64) throw new MaestroCatalogError("MAESTRO_CANONICAL_BOUNDED", "Demasiadas claves.");
  const result: Record<string, unknown> = {};
  for (const key of keys) {
    if (typeof key !== "string") {
      throw new MaestroCatalogError("MAESTRO_CANONICAL_INVALID", "Clave no string en la entrada.");
    }
    if (key === "toJSON") {
      throw new MaestroCatalogError("MAESTRO_HOSTILE_JSON", "toJSON no permitido en la entrada.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(source, key);
    if (!descriptor || !("value" in descriptor)) {
      throw new MaestroCatalogError("MAESTRO_HOSTILE_JSON", "Getter o propiedad hostil rechazada.");
    }
    result[key] = safeCanonicalize(descriptor.value, depth + 1, budget);
  }
  // Explicitly reject any toJSON property even when it is a plain data value.
  if (Object.hasOwn(result, "toJSON")) {
    throw new MaestroCatalogError("MAESTRO_HOSTILE_JSON", "toJSON no permitido en la entrada.");
  }
  return result;
}

export function secretFinding(value: unknown): string | null {
  let canonical: string;
  try {
    canonical = canonicalJson(value);
  } catch {
    return "MAESTRO_CANONICAL_INVALID";
  }
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(canonical)) return "MAESTRO_SECRET_DETECTED";
  }
  return null;
}

export function isCanonicalUtcMs(value: unknown): value is string {
  if (typeof value !== "string" || !CANONICAL_UTC_MS.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString() === value;
}

export function isSafeId(value: unknown): value is string {
  return typeof value === "string" && SAFE_ID.test(value);
}

export function isSafeLabel(value: unknown, maxLength = 160): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maxLength && SAFE_LABEL.test(value);
}

function requireObject(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", `${label} debe ser un objeto.`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string" || value.length === 0 || value.length > maxLength) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", `${label} debe ser texto acotado.`);
  }
  return value;
}

/** Fail-closed catalog parser: exact 18 domains, 180 controls and 540 items. */
export function parseMaestroCatalog(raw: unknown): MaestroCatalog {
  const root = requireObject(raw, "catálogo");
  if (root.schema !== MAESTRO_SCHEMA || typeof root.version !== "string" || !SEMVER.test(root.version)) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Esquema o versión del catálogo inválidos.");
  }
  if (root.runtime !== "tamv.maestro.runtime/v1") {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Runtime declarado incompatible.");
  }
  const counts = requireObject(root.counts, "counts");
  if (counts.domains !== 18 || counts.controls !== 180 || counts.improvements !== 540) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Conteos canónicos incorrectos.");
  }
  const evidenceContract = requireObject(root.evidenceContract, "evidenceContract");
  if (
    evidenceContract.schema !== MAESTRO_BOOKPI_SCHEMA ||
    evidenceContract.resultSchema !== MAESTRO_SKILL_RESULT_SCHEMA ||
    evidenceContract.crownVersion !== MAESTRO_CROWN_VERSION ||
    evidenceContract.grantsAuthority !== false ||
    evidenceContract.operationalVerification !== "UNVERIFIED" ||
    evidenceContract.localVerification !== "AUTOMATED_TESTED"
  ) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Contrato de evidencia inconsistente.");
  }
  if (!Array.isArray(root.domains) || root.domains.length !== 18) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Se esperan 18 dominios.");
  }
  if (!Array.isArray(root.controls) || root.controls.length !== 180) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Se esperan 180 controles.");
  }
  const domainCodes = new Set<string>();
  for (const entry of root.domains) {
    const domain = requireObject(entry, "domain");
    if (typeof domain.code !== "string" || !DOMAIN_CODE.test(domain.code) || domainCodes.has(domain.code)) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Código de dominio inválido o duplicado.");
    }
    if (!/^F[1-7]$/u.test(String(domain.federation)) || domain.controls !== 10) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Dominio sin federación canónica o 10 controles.");
    }
    requireString(domain.name, "domain.name", 120);
    domainCodes.add(domain.code);
  }
  const controlIds = new Set<string>();
  const itemIds = new Set<string>();
  const controls: MaestroControl[] = [];
  for (const entry of root.controls) {
    const control = requireObject(entry, "control");
    const controlId = requireString(control.controlId, "control.controlId", 16);
    if (!CONTROL_ID.test(controlId) || controlIds.has(controlId)) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "ID de control inválido o duplicado.");
    }
    const domainCode = requireString(control.domainCode, "control.domainCode", 8);
    if (!domainCodes.has(domainCode) || !/^F[1-7]$/u.test(String(control.federation))) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Control sin dominio o federación válida.");
    }
    const enforcement = control.enforcement;
    if (typeof enforcement !== "string" || !MAESTRO_ENFORCEMENTS.includes(enforcement as MaestroEnforcement)) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Perfil de enforcement desconocido.");
    }
    const risk = control.risk;
    if (risk !== "low" && risk !== "medium" && risk !== "high") {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Nivel de riesgo inválido.");
    }
    const capability = requireString(control.capability, "control.capability", 120);
    if (!CAPABILITY.test(capability) || !capability.startsWith(`maestro:${domainCode.toLowerCase()}:`)) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Capacidad no canónica.");
    }
    if (!Array.isArray(control.items) || control.items.length !== 3) {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Cada control debe tener 3 mejoras.");
    }
    const items = control.items.map((entryItem) => {
      const item = requireObject(entryItem, "item");
      const id = requireString(item.id, "item.id", 16);
      if (!ID.test(id) || itemIds.has(id)) {
        throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "ID de mejora inválido o duplicado.");
      }
      if (item.layer !== "P0" && item.layer !== "P1" && item.layer !== "P2") {
        throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Capa de mejora inválida.");
      }
      const parsed = {
        id,
        layer: item.layer,
        priority: item.priority,
        statement: requireString(item.statement, "item.statement", 400),
        criterion: requireString(item.criterion, "item.criterion", 300),
      };
      itemIds.add(id);
      return parsed;
    });
    if (items[0].layer !== "P0" || items[1].layer !== "P1" || items[2].layer !== "P2") {
      throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "Orden P0/P1/P2 incorrecto.");
    }
    controlIds.add(controlId);
    controls.push({
      controlId,
      domainCode,
      federation: String(control.federation),
      theme: requireString(control.theme, "control.theme", 160),
      slug: requireString(control.slug, "control.slug", 100),
      enforcement: enforcement as MaestroEnforcement,
      risk,
      approvalRequired: control.approvalRequired === true,
      capability,
      items: items as [MaestroImprovement, MaestroImprovement, MaestroImprovement],
    });
  }
  if (itemIds.size !== 540) {
    throw new MaestroCatalogError("MAESTRO_CATALOG_INVALID", "No se cubren las 540 mejoras.");
  }
  const domains: MaestroDomain[] = (root.domains as Record<string, unknown>[]).map((entry) => ({
    code: String(entry.code),
    federation: String(entry.federation),
    name: String(entry.name),
    controls: 10,
  }));
  return {
    schema: MAESTRO_SCHEMA,
    version: root.version,
    source: requireString(root.source, "source", 400),
    runtime: "tamv.maestro.runtime/v1",
    counts: { domains: 18, controls: 180, improvements: 540 },
    evidenceContract: {
      schema: MAESTRO_BOOKPI_SCHEMA,
      resultSchema: MAESTRO_SKILL_RESULT_SCHEMA,
      crownVersion: MAESTRO_CROWN_VERSION,
      grantsAuthority: false,
      operationalVerification: "UNVERIFIED",
      localVerification: "AUTOMATED_TESTED",
    },
    domains,
    controls,
  };
}

export function getMaestroItem(
  catalog: MaestroCatalog,
  itemId: string,
): { control: MaestroControl; item: MaestroImprovement } {
  if (!ID.test(itemId)) {
    throw new MaestroCatalogError("MAESTRO_ITEM_UNKNOWN", "ID de mejora inválido.");
  }
  for (const control of catalog.controls) {
    const item = control.items.find((candidate) => candidate.id === itemId);
    if (item) return { control, item };
  }
  throw new MaestroCatalogError("MAESTRO_ITEM_UNKNOWN", "Mejora no registrada en el catálogo.");
}

export interface MaestroContract {
  itemId: string;
  controlId: string;
  domainCode: string;
  theme: string;
  slug: string;
  enforcement: MaestroEnforcement;
  layer: MaestroLayer;
  capability: string;
  risk: MaestroRisk;
  approvalRequired: boolean;
  maxCalls: number;
  maxOperations: number;
  maxCostUsd: number;
  timeoutMs: number;
  contractDigest: string;
}

/** Deterministic per-item control contract compiled from the catalog. */
export function compileMaestroContract(
  catalog: MaestroCatalog,
  itemId: string,
): MaestroContract {
  const { control, item } = getMaestroItem(catalog, itemId);
  const riskWeight = control.risk === "high" ? 2 : control.risk === "medium" ? 1 : 0;
  const contract: Omit<MaestroContract, "contractDigest"> = {
    itemId,
    controlId: control.controlId,
    domainCode: control.domainCode,
    theme: control.theme,
    slug: control.slug,
    enforcement: control.enforcement,
    layer: item.layer,
    capability: control.capability,
    risk: control.risk,
    approvalRequired: control.approvalRequired,
    maxCalls: 1,
    maxOperations: 8 + riskWeight * 4,
    maxCostUsd: control.risk === "high" ? 0.5 : 1,
    timeoutMs: 5_000 + riskWeight * 2_000,
  };
  return {
    ...contract,
    contractDigest: sha256Digest(canonicalJson({ schema: MAESTRO_SCHEMA, version: catalog.version, ...contract })),
  };
}

export function isSafeSemver(value: unknown): value is string {
  return typeof value === "string" && SEMVER.test(value);
}

export function isSha256Digest(value: unknown): value is string {
  return typeof value === "string" && SHA256.test(value);
}
