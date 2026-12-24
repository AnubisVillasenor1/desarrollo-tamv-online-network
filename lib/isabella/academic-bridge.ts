/**
 * Puente académico de Isabella (TAMV Online Network).
 *
 * Conecta la capa interna de Isabella con diez destinos de información
 * académica y técnica: Red Hat, alphaXiv, Mendeley, Zenodo, Figshare, ORCID,
 * OSF, AVIXA Xchange, GitHub y Frontiers (vía Crossref, prefijo 10.3389).
 *
 * Garantías:
 * - Hosts fijos en constantes; no se acepta una URL arbitraria del usuario.
 * - Redirecciones HTTP bloqueadas (`redirect: "error"`), sin cookies ni
 *   credenciales de navegador (`credentials: "omit"`).
 * - Tiempo límite por proveedor y respuesta acotada por bytes.
 * - Credenciales sólo por variables de entorno del servidor y jamás se
 *   devuelven en la respuesta; los proveedores que las requieren fallan
 *   cerrado (`UNCONFIGURED`) si no están configuradas.
 * - Los metadatos recuperados son datos no confiables: no se ejecutan, no se
 *   indexan como verdad y no implican entrenamiento, certificación ni
 *   verificación científica. `operationalVerification: "UNVERIFIED"`.
 *
 * Reconciliación:
 * - Zenodo, Figshare y GitHub delegan en `searchLiterature` (literary-engine)
 *   para reutilizar su allowlist, límites y normalización.
 * - ORCID, OSF y Frontiers se consultan en sus APIs públicas fijas.
 * - Red Hat usa el puerto público de búsqueda de acceso a conocimiento; el
 *   cliente OAuth existente (`lib/integrations/redhat/client.mjs`) sigue siendo
 *   la vía para API autenticada de suscripción.
 * - alphaXiv sigue el protocolo MCP HTTP sin estado y sólo expone la
 *   operación de lectura `discover_papers`.
 * - AVIXA Xchange se consulta en el buscador público del sitio.
 * - Mendeley exige token OAuth (`MENDELEY_ACCESS_TOKEN`).
 */
import { createHash } from "node:crypto";

import { searchLiterature, LiteraryEngineError, type LiteraryRecord } from "./literary-engine.ts";

type Env = Readonly<Record<string, string | undefined>>;

export const ACADEMIC_BRIDGE_SCHEMA = "tamv.isabella.academic-bridge.v1" as const;
export const ACADEMIC_BRIDGE_VERIFICATION = "UNVERIFIED" as const;

export const ACADEMIC_PROVIDER_IDS = [
  "redhat",
  "alphaxiv",
  "mendeley",
  "zenodo",
  "figshare",
  "orcid",
  "osf",
  "avixa",
  "github",
  "frontiers",
] as const;
export type AcademicProviderId = (typeof ACADEMIC_PROVIDER_IDS)[number];

export const ACADEMIC_BRIDGE_LIMITS = {
  minQueryChars: 2,
  maxQueryChars: 200,
  defaultLimitPerProvider: 5,
  maxLimitPerProvider: 10,
  maxTotalRecords: 60,
  defaultTimeoutMs: 5_000,
  minTimeoutMs: 1_000,
  maxTimeoutMs: 15_000,
  maxResponseBytes: 512 * 1024,
  redirectsAllowed: false,
  credentialsForwarded: false,
} as const;

export interface AcademicProviderDescriptor {
  readonly id: AcademicProviderId;
  readonly label: string;
  readonly category: "institutional" | "preprint" | "publisher" | "repository" | "identifier" | "code" | "industry";
  readonly access: "public" | "credentialed";
  readonly credentialEnv?: string;
  readonly endpointHost: string;
  readonly transport: "literary-engine" | "json-api" | "mcp-http" | "site-search";
  readonly reuses: string;
  readonly notes: string;
  readonly operationalVerification: typeof ACADEMIC_BRIDGE_VERIFICATION;
}

export const ACADEMIC_PROVIDERS: readonly AcademicProviderDescriptor[] = [
  {
    id: "redhat",
    label: "Red Hat Knowledge Base / Customer Portal",
    category: "institutional",
    access: "public",
    endpointHost: "access.redhat.com",
    transport: "json-api",
    reuses: "lib/integrations/redhat/client.mjs (OAuth de suscripción, separado)",
    notes: "Búsqueda pública de acceso a conocimiento. La API autenticada de suscripción sigue en el cliente Red Hat existente y no se invoca aquí.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "alphaxiv",
    label: "alphaXiv MCP (lectura)",
    category: "preprint",
    access: "credentialed",
    credentialEnv: "ALPHAXIV_MCP_API_KEY",
    endpointHost: "api.alphaxiv.org",
    transport: "mcp-http",
    reuses: "contrato documentado en docs/mcp/alphaxiv-mcp-bridge.md",
    notes: "MCP HTTP sin estado; sólo la herramienta de lectura discover_papers. Puede consumir créditos del modelo del proveedor.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "mendeley",
    label: "Mendeley Catalog",
    category: "identifier",
    access: "credentialed",
    credentialEnv: "MENDELEY_ACCESS_TOKEN",
    endpointHost: "api.mendeley.com",
    transport: "json-api",
    reuses: "ninguno previo; cliente nuevo fail-closed",
    notes: "Catálogo Mendeley; requiere token OAuth emitido por el propietario de la cuenta. Sin token no se realiza ninguna petición.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "zenodo",
    label: "Zenodo",
    category: "repository",
    access: "public",
    endpointHost: "zenodo.org",
    transport: "literary-engine",
    reuses: "lib/isabella/literary-engine.ts",
    notes: "Metadatos públicos de registros depositados; no implican revisión por pares ni autenticidad.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "figshare",
    label: "Figshare",
    category: "repository",
    access: "public",
    endpointHost: "api.figshare.com",
    transport: "literary-engine",
    reuses: "lib/isabella/literary-engine.ts",
    notes: "Búsqueda pública de artículos y datasets; contenido no verificado.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "orcid",
    label: "ORCID Public API",
    category: "identifier",
    access: "public",
    endpointHost: "pub.orcid.org",
    transport: "json-api",
    reuses: "registro de integración ORCID existente para OAuth de escritura",
    notes: "Búsqueda pública expandida y lectura de trabajos por ORCID iD; no expone correos ni datos de contacto. Escritura OAuth queda fuera.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "osf",
    label: "OSF Preprints",
    category: "preprint",
    access: "public",
    endpointHost: "api.osf.io",
    transport: "json-api",
    reuses: "lib/ecosystem/public-research-providers.ts (mismo host y límites)",
    notes: "Filtro público por título de preprint; no es búsqueda de texto completo.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "avixa",
    label: "AVIXA Xchange / AVIXA",
    category: "industry",
    access: "public",
    endpointHost: "www.avixa.org",
    transport: "site-search",
    reuses: "ninguno previo; buscador público del sitio",
    notes: "Índice público de artículos y recursos de industria audiovisual. Xchange redirige al sitio comunitario de AVIXA; sólo se devuelven enlaces del dominio fijo.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "github",
    label: "GitHub",
    category: "code",
    access: "public",
    endpointHost: "api.github.com",
    transport: "literary-engine",
    reuses: "lib/isabella/literary-engine.ts",
    notes: "Búsqueda pública de repositorios; no accede a repositorios privados ni a código autenticado.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
  {
    id: "frontiers",
    label: "Frontiers (Crossref prefijo 10.3389)",
    category: "publisher",
    access: "public",
    endpointHost: "api.crossref.org",
    transport: "json-api",
    reuses: "mismo host Crossref de literary-engine.ts; consulta por prefijo editorial",
    notes: "Metadatos Crossref publicados por Frontiers Media SA (prefijo DOI 10.3389). No implica acceso al texto completo ni endoso.",
    operationalVerification: ACADEMIC_BRIDGE_VERIFICATION,
  },
];

export class AcademicBridgeError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "AcademicBridgeError";
    this.code = code;
  }
}

class AcademicProviderError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "AcademicProviderError";
    this.code = code;
  }
}

export interface AcademicBridgeRecord {
  readonly recordId: string;
  readonly provider: AcademicProviderId;
  readonly providerRecordId: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly abstract?: string;
  readonly publishedAt?: string;
  readonly doi?: string;
  readonly url?: string;
  readonly resourceType?: string;
  readonly retrievedAt: string;
  readonly provenance: {
    readonly endpoint: string;
    readonly retrievedAt: string;
    readonly metadataDigestSha256: string;
  };
}

export interface AcademicProviderReport {
  readonly id: AcademicProviderId;
  readonly status: "COMPLETED" | "FAILED" | "UNCONFIGURED" | "BLOCKED";
  readonly access: "public" | "credentialed";
  readonly endpointHost: string;
  readonly count: number;
  readonly durationMs: number;
  readonly errorCode?: string;
}

export interface AcademicSearchResult {
  readonly schema: typeof ACADEMIC_BRIDGE_SCHEMA;
  readonly status: "COMPLETED" | "PARTIAL" | "FAILED";
  readonly verification: typeof ACADEMIC_BRIDGE_VERIFICATION;
  readonly query: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly providersPlanned: readonly AcademicProviderId[];
  readonly providersCompleted: readonly AcademicProviderId[];
  readonly providerResults: readonly AcademicProviderReport[];
  readonly records: readonly AcademicBridgeRecord[];
  readonly limits: typeof ACADEMIC_BRIDGE_LIMITS;
  readonly boundaries: readonly string[];
}

export type AcademicLiterarySearch = typeof searchLiterature;

export interface AcademicBridgeDeps {
  readonly env?: Env;
  readonly fetchImpl?: typeof fetch;
  readonly literarySearch?: AcademicLiterarySearch;
  readonly now?: () => Date;
}

export interface AcademicSearchInput {
  readonly query: string;
  readonly providers: readonly AcademicProviderId[];
  readonly limitPerProvider: number;
  readonly timeoutMs: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value: unknown, max = 2_000): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : undefined;
}

function safeIso(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function safeDoi(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  return /^10\.\d{4,9}\/\S+$/.test(cleaned) ? cleaned.slice(0, 256) : undefined;
}

const SENSITIVE_URL_PARAMS = new Set(["token", "access_token", "refresh_token", "api_key", "apikey", "key", "secret", "auth", "authorization", "signature", "sig", "password"]);

function sanitizeUrl(value: unknown, baseOrigin?: string): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  let parsed: URL;
  try {
    parsed = baseOrigin ? new URL(value.trim(), baseOrigin) : new URL(value.trim());
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return undefined;
  if (parsed.username || parsed.password) return undefined;
  if (baseOrigin && parsed.origin !== new URL(baseOrigin).origin) return undefined;
  for (const key of [...parsed.searchParams.keys()]) {
    if (SENSITIVE_URL_PARAMS.has(key.toLowerCase())) parsed.searchParams.delete(key);
  }
  parsed.hash = "";
  const out = parsed.toString();
  return out.length <= 1_200 ? out : undefined;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function normalizeStringList(value: unknown, max = 40): string[] {
  if (typeof value === "string" && value.trim()) return [value.trim().slice(0, 300)];
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && item.trim()) out.push(item.trim().slice(0, 300));
    else if (isRecord(item)) {
      const name = [item.given, item.first_name, item.givenName, item.family, item.last_name, item.familyName, item.name, item.display_name]
        .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
        .join(" ")
        .trim();
      if (name) out.push(name.slice(0, 300));
    }
    if (out.length >= max) break;
  }
  return out;
}

interface RecordDraft {
  readonly providerRecordId: string;
  readonly title: string;
  readonly authors?: readonly string[];
  readonly abstract?: string;
  readonly publishedAt?: string;
  readonly doi?: string;
  readonly url?: string;
  readonly resourceType?: string;
}

function buildRecord(
  provider: AcademicProviderId,
  endpoint: string,
  draft: RecordDraft,
  retrievedAt: string,
): AcademicBridgeRecord | null {
  const providerRecordId = draft.providerRecordId.trim().slice(0, 512);
  const title = cleanText(draft.title, 2_000);
  if (!providerRecordId || !title) return null;
  const authors = normalizeStringList(draft.authors);
  const doi = safeDoi(draft.doi);
  const url = sanitizeUrl(draft.url);
  const abstract = cleanText(draft.abstract, 8_000);
  const publishedAt = safeIso(draft.publishedAt);
  const resourceType = cleanText(draft.resourceType, 120);
  const core = {
    provider,
    providerRecordId,
    title,
    authors,
    ...(abstract ? { abstract } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(doi ? { doi } : {}),
    ...(url ? { url } : {}),
    ...(resourceType ? { resourceType } : {}),
    endpoint,
  };
  return {
    recordId: `${provider}:${sha256Hex(providerRecordId).slice(0, 24)}`,
    provider,
    providerRecordId,
    title,
    authors,
    ...(abstract ? { abstract } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(doi ? { doi } : {}),
    ...(url ? { url } : {}),
    ...(resourceType ? { resourceType } : {}),
    retrievedAt,
    provenance: {
      endpoint,
      retrievedAt,
      metadataDigestSha256: sha256Hex(JSON.stringify(core)),
    },
  };
}

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AcademicProviderError("INVALID_JSON", "El proveedor devolvió JSON inválido.");
  }
}

async function readBoundedText(
  response: Response,
  signal: AbortSignal,
  maxBytes = ACADEMIC_BRIDGE_LIMITS.maxResponseBytes,
): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) {
    throw new AcademicProviderError("RESPONSE_TOO_LARGE", "La respuesta excede el límite de bytes.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel(); } catch { /* ignore */ }
        throw new AcademicProviderError("RESPONSE_TOO_LARGE", "La respuesta excede el límite de bytes.");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof AcademicProviderError) throw error;
    throw new AcademicProviderError(signal.aborted ? "TIMEOUT" : "NETWORK_ERROR", "Lectura interrumpida.");
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new AcademicProviderError("INVALID_ENCODING", "La respuesta no es UTF-8 válida.");
  }
}

interface FetchJsonOptions {
  readonly method?: "GET" | "POST";
  readonly headers?: Record<string, string>;
  readonly body?: string;
}

async function fetchJson(
  fetchImpl: typeof fetch,
  url: URL,
  timeoutMs: number,
  options: FetchJsonOptions = {},
): Promise<unknown> {
  const signal = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: options.method ?? "GET",
      headers: { accept: "application/json", ...(options.headers ?? {}) },
      body: options.body,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal,
    });
  } catch {
    throw new AcademicProviderError(signal.aborted ? "TIMEOUT" : "NETWORK_ERROR", "No se pudo contactar al proveedor.");
  }
  if (!response.ok) {
    throw new AcademicProviderError(response.status === 429 ? "RATE_LIMITED" : "UPSTREAM_HTTP_ERROR", `El proveedor respondió HTTP ${response.status}.`);
  }
  const text = await readBoundedText(response, signal);
  return parseJsonText(text);
}

function firstArrayProperty(value: unknown, keys: readonly string[]): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return null;
  for (const key of keys) {
    if (Array.isArray(value[key])) return value[key] as unknown[];
  }
  return null;
}

/* --------------------------- Proveedores públicos --------------------------- */

async function searchRedHat(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch): Promise<RecordDraft[]> {
  const url = new URL("https://access.redhat.com/hydra/rest/search/kcs");
  url.searchParams.set("q", query);
  url.searchParams.set("rows", String(limit));
  const payload = await fetchJson(fetchImpl, url, timeoutMs);
  const docs = firstArrayProperty(isRecord(payload) && isRecord(payload.response) ? payload.response : null, ["docs"]);
  if (!docs) throw new AcademicProviderError("INVALID_RESPONSE", "Red Hat no devolvió la lista esperada.");
  return docs.slice(0, limit).flatMap((item, index) => {
    if (!isRecord(item)) return [];
    const title = cleanText(item.publishedTitle ?? item.documentTitle ?? item.title, 2_000);
    if (!title) return [];
    const id = String(item.id ?? item.documentId ?? item.resource_uri ?? `result-${index + 1}`);
    const draft: RecordDraft = {
      providerRecordId: id,
      title,
      abstract: cleanText(item.abstract ?? item.docs_text_store, 8_000) ?? "",
      publishedAt: safeIso(item.lastModifiedDate ?? item.timestamp),
      url: sanitizeUrl(item.view_uri ?? item.resource_uri ?? item.uri),
      resourceType: cleanText(item.documentKind ?? item.document_kind, 120) ?? "knowledge-base",
    };
    return [draft];
  });
}

async function searchOrcid(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch): Promise<RecordDraft[]> {
  const url = new URL("https://pub.orcid.org/v3.0/expanded-search/");
  url.searchParams.set("q", query);
  url.searchParams.set("rows", String(limit));
  const payload = await fetchJson(fetchImpl, url, timeoutMs, { headers: { accept: "application/json" } });
  const results = firstArrayProperty(payload, ["expanded-result"]);
  if (!results) throw new AcademicProviderError("INVALID_RESPONSE", "ORCID no devolvió la lista esperada.");
  return results.slice(0, limit).flatMap((item) => {
    if (!isRecord(item)) return [];
    const orcidId = typeof item["orcid-id"] === "string" ? item["orcid-id"].trim() : "";
    if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcidId)) return [];
    const credit = cleanText(item["credit-name"], 500);
    const composed = [item["given-names"], item["family-names"]].filter((part): part is string => typeof part === "string" && part.trim().length > 0).join(" ");
    const title = credit ?? (composed ? composed : orcidId);
    const institutions = Array.isArray(item["institution-name"])
      ? item["institution-name"].filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
      : [];
    const draft: RecordDraft = {
      providerRecordId: orcidId,
      title,
      authors: institutions.length > 0 ? [institutions.slice(0, 3).join("; ")] : [],
      url: `https://orcid.org/${orcidId}`,
      resourceType: "researcher",
    };
    return [draft];
  });
}

async function searchOsf(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch): Promise<RecordDraft[]> {
  const url = new URL("https://api.osf.io/v2/preprints/");
  url.searchParams.set("filter[title]", query);
  url.searchParams.set("page[size]", String(limit));
  const payload = await fetchJson(fetchImpl, url, timeoutMs, { headers: { accept: "application/vnd.api+json" } });
  const data = isRecord(payload) && Array.isArray(payload.data) ? payload.data : null;
  if (!data) throw new AcademicProviderError("INVALID_RESPONSE", "OSF no devolvió la lista esperada.");
  return data.slice(0, limit).flatMap((item) => {
    if (!isRecord(item) || !isRecord(item.attributes)) return [];
    const attrs = item.attributes;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const title = cleanText(attrs.title, 2_000);
    if (!id || !title) return [];
    const draft: RecordDraft = {
      providerRecordId: id,
      title,
      abstract: cleanText(attrs.description, 8_000) ?? "",
      publishedAt: safeIso(attrs.date_published ?? attrs.original_publication_date),
      doi: typeof attrs.doi === "string" ? attrs.doi : undefined,
      url: `https://osf.io/${encodeURIComponent(id)}/`,
      resourceType: "preprint",
    };
    return [draft];
  });
}

async function searchFrontiers(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch): Promise<RecordDraft[]> {
  const url = new URL("https://api.crossref.org/prefixes/10.3389/works");
  url.searchParams.set("query.bibliographic", query);
  url.searchParams.set("rows", String(limit));
  const payload = await fetchJson(fetchImpl, url, timeoutMs);
  const items = isRecord(payload) && isRecord(payload.message) && Array.isArray(payload.message.items)
    ? payload.message.items
    : null;
  if (!items) throw new AcademicProviderError("INVALID_RESPONSE", "Crossref/Frontiers no devolvió la lista esperada.");
  return items.slice(0, limit).flatMap((item) => {
    if (!isRecord(item)) return [];
    const doi = typeof item.DOI === "string" ? item.DOI : "";
    if (!doi) return [];
    const title = cleanText(Array.isArray(item.title) ? item.title[0] : item.title, 2_000);
    if (!title) return [];
    const dateParts = isRecord(item.issued) && Array.isArray(item.issued["date-parts"]) && Array.isArray(item.issued["date-parts"][0])
      ? item.issued["date-parts"][0] as unknown[]
      : null;
    let publishedAt: string | undefined;
    if (dateParts && typeof dateParts[0] === "number") {
      const year = dateParts[0];
      const month = typeof dateParts[1] === "number" ? dateParts[1] : 1;
      const day = typeof dateParts[2] === "number" ? dateParts[2] : 1;
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) publishedAt = date.toISOString();
    }
    const authors = Array.isArray(item.author)
      ? item.author.filter(isRecord).map((author) => [author.given, author.family].filter((part): part is string => typeof part === "string" && part.trim().length > 0).join(" ")).filter(Boolean)
      : [];
    const draft: RecordDraft = {
      providerRecordId: doi,
      title,
      authors,
      abstract: cleanText(item.abstract, 8_000) ?? "",
      publishedAt,
      doi,
      url: sanitizeUrl(`https://doi.org/${doi}`),
      resourceType: cleanText(item.type, 120) ?? "journal-article",
    };
    return [draft];
  });
}

async function searchAvixa(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch): Promise<RecordDraft[]> {
  const url = new URL("https://www.avixa.org/api/search");
  url.searchParams.set("q", query);
  const payload = await fetchJson(fetchImpl, url, timeoutMs);
  const results = firstArrayProperty(payload, ["results"]);
  if (!results) throw new AcademicProviderError("INVALID_RESPONSE", "AVIXA no devolvió la lista esperada.");
  const base = "https://www.avixa.org";
  const seen = new Set<string>();
  const drafts: RecordDraft[] = [];
  for (const item of results) {
    if (drafts.length >= limit) break;
    if (!isRecord(item)) continue;
    const title = cleanText(item.title, 2_000);
    const target = sanitizeUrl(item.url, base);
    if (!title || !target || seen.has(target)) continue;
    seen.add(target);
    drafts.push({
      providerRecordId: target,
      title,
      url: target,
      resourceType: cleanText(item.contentType, 120) ?? "resource",
    });
  }
  return drafts;
}

/* ---------------------- Proveedores con credencial propia ------------------- */

function credentialFromEnv(env: Env, name: string): string {
  const value = env[name]?.trim() ?? "";
  if (!value) throw new AcademicProviderError("UNCONFIGURED", `${name} no está configurado.`);
  if (value.length < 16 || /\s/.test(value) || /[\u0000-\u001f\u007f]/u.test(value)) {
    throw new AcademicProviderError("CREDENTIAL_INVALID", `${name} tiene un formato inválido.`);
  }
  return value;
}

async function searchMendeley(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch, env: Env): Promise<RecordDraft[]> {
  const token = credentialFromEnv(env, "MENDELEY_ACCESS_TOKEN");
  const url = new URL("https://api.mendeley.com/search/catalog");
  url.searchParams.set("query", query);
  url.searchParams.set("limit", String(limit));
  let payload: unknown;
  try {
    payload = await fetchJson(fetchImpl, url, timeoutMs, { headers: { authorization: `Bearer ${token}`, accept: "application/json" } });
  } catch (error) {
    if (error instanceof AcademicProviderError && error.code === "UPSTREAM_HTTP_ERROR") {
      throw new AcademicProviderError("UPSTREAM_AUTH_OR_HTTP_ERROR", error.message);
    }
    throw error;
  }
  const items = Array.isArray(payload) ? payload : firstArrayProperty(payload, ["results", "items", "documents"]);
  if (!items) throw new AcademicProviderError("INVALID_RESPONSE", "Mendeley no devolvió la lista esperada.");
  return items.slice(0, limit).flatMap((item) => {
    if (!isRecord(item)) return [];
    const id = String(item.id ?? item.catalog_id ?? item.doi ?? "");
    const title = cleanText(item.title, 2_000);
    if (!id || !title) return [];
    const authors = normalizeStringList(item.authors);
    let publishedAt: string | undefined;
    if (typeof item.year === "number" || typeof item.year === "string") {
      const year = Number(item.year);
      if (Number.isInteger(year) && year >= 1000 && year <= 3000) publishedAt = `${year}-01-01T00:00:00.000Z`;
    }
    const draft: RecordDraft = {
      providerRecordId: id,
      title,
      authors,
      abstract: cleanText(item.abstract, 8_000) ?? "",
      publishedAt,
      doi: typeof item.doi === "string" ? item.doi : undefined,
      url: sanitizeUrl(item.link ?? item.website ?? (typeof item.doi === "string" ? `https://doi.org/${item.doi}` : undefined)),
      resourceType: cleanText(item.type, 120) ?? "catalog-record",
    };
    return [draft];
  });
}

interface JsonRpcReply {
  readonly result?: unknown;
  readonly error?: unknown;
}

function parseRpcBody(text: string): Record<string, unknown> {
  const direct = (() => { try { return JSON.parse(text) as unknown; } catch { return null; } })();
  if (isRecord(direct)) return direct;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      const parsed = JSON.parse(payload) as unknown;
      if (isRecord(parsed)) return parsed;
    } catch { /* skip malformed SSE line */ }
  }
  throw new AcademicProviderError("INVALID_JSON", "alphaXiv devolvió una respuesta MCP ilegible.");
}

async function alphaXivRpc(
  fetchImpl: typeof fetch,
  apiKey: string,
  method: string,
  params: Record<string, unknown> | undefined,
  id: number,
  timeoutMs: number,
  expectBody: boolean,
): Promise<JsonRpcReply> {
  const url = new URL("https://api.alphaxiv.org/mcp/v1");
  const signal = AbortSignal.timeout(timeoutMs);
  const body: Record<string, unknown> = { jsonrpc: "2.0", method };
  if (params !== undefined) body.params = params;
  if (expectBody) body.id = id;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${apiKey}`,
        "mcp-protocol-version": "2025-11-25",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal,
    });
  } catch {
    throw new AcademicProviderError(signal.aborted ? "TIMEOUT" : "NETWORK_ERROR", "No se pudo contactar a alphaXiv.");
  }
  if (!response.ok) {
    throw new AcademicProviderError(response.status === 401 || response.status === 403 ? "UPSTREAM_AUTH_ERROR" : response.status === 429 ? "RATE_LIMITED" : "UPSTREAM_HTTP_ERROR", `alphaXiv respondió HTTP ${response.status}.`);
  }
  if (!expectBody) {
    try { await response.body?.cancel(); } catch { /* ignore */ }
    return {};
  }
  const text = await readBoundedText(response, signal);
  const parsed = parseRpcBody(text);
  if (parsed.error !== undefined && parsed.error !== null) {
    throw new AcademicProviderError("UPSTREAM_RPC_ERROR", "alphaXiv rechazó la operación MCP.");
  }
  return { result: parsed.result, error: parsed.error };
}

function extractMcpPapers(result: unknown): unknown[] {
  if (!isRecord(result)) throw new AcademicProviderError("INVALID_RESPONSE", "alphaXiv no devolvió resultado MCP.");
  const structured = result.structuredContent;
  const fromStructured = firstArrayProperty(structured, ["papers", "results", "items", "data"]);
  if (fromStructured) return fromStructured;
  const content = Array.isArray(result.content) ? result.content : [];
  const texts = content
    .filter((item): item is Record<string, unknown> => isRecord(item) && item.type === "text" && typeof item.text === "string")
    .map((item) => item.text as string);
  if (texts.length === 0) throw new AcademicProviderError("INVALID_RESPONSE", "alphaXiv no devolvió contenido textual.");
  const joined = texts.join("\n").trim();
  let parsed: unknown;
  try { parsed = JSON.parse(joined); } catch { parsed = null; }
  const fromText = firstArrayProperty(parsed, ["papers", "results", "items", "data"]);
  if (fromText) return fromText;
  if (Array.isArray(parsed)) return parsed;
  throw new AcademicProviderError("INVALID_RESPONSE", "El resultado de alphaXiv no contiene una lista de trabajos reconocible.");
}

async function searchAlphaXiv(query: string, limit: number, timeoutMs: number, fetchImpl: typeof fetch, env: Env): Promise<RecordDraft[]> {
  const apiKey = credentialFromEnv(env, "ALPHAXIV_MCP_API_KEY");
  const initialize = await alphaXivRpc(fetchImpl, apiKey, "initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "tamv-isabella-academic-bridge", version: "1.0.0" },
  }, 1, timeoutMs, true);
  if (!isRecord(initialize.result)) throw new AcademicProviderError("INVALID_RESPONSE", "alphaXiv no completó initialize.");
  await alphaXivRpc(fetchImpl, apiKey, "notifications/initialized", undefined, 0, timeoutMs, false);
  const call = await alphaXivRpc(fetchImpl, apiKey, "tools/call", {
    name: "discover_papers",
    arguments: { query, limit },
  }, 2, timeoutMs, true);
  const papers = extractMcpPapers(call.result);
  return papers.slice(0, limit).flatMap((item, index) => {
    if (!isRecord(item)) return [];
    const title = cleanText(item.title ?? item.paper_title ?? item.name, 2_000);
    if (!title) return [];
    const rawId = item.id ?? item.paper_id ?? item.paperId ?? item.universal_id ?? item.doi ?? item.url ?? `paper-${index + 1}`;
    const draft: RecordDraft = {
      providerRecordId: String(rawId),
      title,
      authors: normalizeStringList(item.authors ?? item.creators ?? item.author),
      abstract: cleanText(item.abstract ?? item.summary ?? item.tldr, 8_000) ?? "",
      publishedAt: safeIso(item.publication_date ?? item.publishedAt ?? item.date ?? item.created_at),
      doi: typeof item.doi === "string" ? item.doi : undefined,
      url: sanitizeUrl(item.url ?? item.link ?? item.pdf_url ?? item.alphaxiv_url),
      resourceType: cleanText(item.type ?? item.resource_type, 120) ?? "paper",
    };
    return [draft];
  });
}

/* --------------------- Proveedores delegados al motor literario ------------- */

const LITERARY_DELEGATES: readonly AcademicProviderId[] = ["zenodo", "figshare", "github"];

async function searchViaLiteraryEngine(
  provider: "zenodo" | "figshare" | "github",
  query: string,
  limit: number,
  timeoutMs: number,
  deps: AcademicBridgeDeps,
): Promise<RecordDraft[]> {
  const run = deps.literarySearch ?? searchLiterature;
  let result: Awaited<ReturnType<AcademicLiterarySearch>>;
  try {
    result = await run({ query, providers: [provider], limit, timeoutMs });
  } catch (error) {
    if (error instanceof LiteraryEngineError) throw new AcademicProviderError(error.code, error.message);
    throw new AcademicProviderError("PROVIDER_UNEXPECTED_ERROR", "Fallo inesperado del motor literario.");
  }
  const providerResult = result.providerResults.find((entry) => entry.provider === provider);
  if (!providerResult || providerResult.status !== "COMPLETED") {
    const code = providerResult?.errorCode ?? "PROVIDER_FAILED";
    const status = providerResult?.status === "BLOCKED" ? "BLOCKED" : "FAILED";
    throw Object.assign(new AcademicProviderError(code, "El proveedor literario no completó la consulta."), { bridgeStatus: status });
  }
  const records: LiteraryRecord[] = providerResult.records.slice(0, limit);
  return records.map((item) => ({
    providerRecordId: item.providerRecordId,
    title: item.title,
    authors: item.authors,
    abstract: item.abstract,
    publishedAt: item.publishedAt,
    doi: item.doi,
    url: item.url,
    resourceType: item.resourceType,
  }));
}

type ProviderExecutor = (
  query: string,
  limit: number,
  timeoutMs: number,
  deps: Required<Pick<AcademicBridgeDeps, "fetchImpl" | "env">>,
) => Promise<RecordDraft[]>;

type DirectAcademicProviderId = Exclude<AcademicProviderId, "zenodo" | "figshare" | "github">;

const PROVIDER_EXECUTORS: Record<DirectAcademicProviderId, ProviderExecutor> = {
  redhat: (query, limit, timeoutMs, deps) => searchRedHat(query, limit, timeoutMs, deps.fetchImpl),
  orcid: (query, limit, timeoutMs, deps) => searchOrcid(query, limit, timeoutMs, deps.fetchImpl),
  osf: (query, limit, timeoutMs, deps) => searchOsf(query, limit, timeoutMs, deps.fetchImpl),
  frontiers: (query, limit, timeoutMs, deps) => searchFrontiers(query, limit, timeoutMs, deps.fetchImpl),
  avixa: (query, limit, timeoutMs, deps) => searchAvixa(query, limit, timeoutMs, deps.fetchImpl),
  mendeley: (query, limit, timeoutMs, deps) => searchMendeley(query, limit, timeoutMs, deps.fetchImpl, deps.env),
  alphaxiv: (query, limit, timeoutMs, deps) => searchAlphaXiv(query, limit, timeoutMs, deps.fetchImpl, deps.env),
};

function providerById(id: AcademicProviderId): AcademicProviderDescriptor {
  const found = ACADEMIC_PROVIDERS.find((provider) => provider.id === id);
  if (!found) throw new AcademicBridgeError("PROVIDER_UNSUPPORTED", `Proveedor no registrado: ${id}`);
  return found;
}

export function parseAcademicSearchInput(raw: unknown): AcademicSearchInput {
  if (!isRecord(raw)) throw new AcademicBridgeError("INVALID_ACADEMIC_QUERY", "La solicitud debe ser un objeto.");
  if (typeof raw.query !== "string") throw new AcademicBridgeError("INVALID_ACADEMIC_QUERY", "query es obligatorio.");
  const query = raw.query.replace(/\s+/g, " ").trim();
  if (query.length < ACADEMIC_BRIDGE_LIMITS.minQueryChars || query.length > ACADEMIC_BRIDGE_LIMITS.maxQueryChars) {
    throw new AcademicBridgeError("INVALID_ACADEMIC_QUERY", `query debe tener entre ${ACADEMIC_BRIDGE_LIMITS.minQueryChars} y ${ACADEMIC_BRIDGE_LIMITS.maxQueryChars} caracteres.`);
  }
  let providers: AcademicProviderId[];
  if (raw.providers === undefined) {
    providers = [...ACADEMIC_PROVIDER_IDS];
  } else {
    if (!Array.isArray(raw.providers) || raw.providers.length === 0 || raw.providers.length > ACADEMIC_PROVIDER_IDS.length) {
      throw new AcademicBridgeError("INVALID_ACADEMIC_PROVIDERS", "providers debe ser una lista no vacía de proveedores registrados.");
    }
    const seen = new Set<AcademicProviderId>();
    for (const item of raw.providers) {
      if (typeof item !== "string" || !(ACADEMIC_PROVIDER_IDS as readonly string[]).includes(item)) {
        throw new AcademicBridgeError("INVALID_ACADEMIC_PROVIDERS", "providers contiene un identificador no registrado.");
      }
      seen.add(item as AcademicProviderId);
    }
    providers = [...seen];
  }
  let limitPerProvider: number = ACADEMIC_BRIDGE_LIMITS.defaultLimitPerProvider;
  if (raw.limit_per_provider !== undefined) {
    const value = raw.limit_per_provider;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > ACADEMIC_BRIDGE_LIMITS.maxLimitPerProvider) {
      throw new AcademicBridgeError("INVALID_ACADEMIC_LIMIT", `limit_per_provider debe ser un entero entre 1 y ${ACADEMIC_BRIDGE_LIMITS.maxLimitPerProvider}.`);
    }
    limitPerProvider = value;
  }
  let timeoutMs: number = ACADEMIC_BRIDGE_LIMITS.defaultTimeoutMs;
  if (raw.timeout_ms !== undefined) {
    const value = raw.timeout_ms;
    if (typeof value !== "number" || !Number.isInteger(value) || value < ACADEMIC_BRIDGE_LIMITS.minTimeoutMs || value > ACADEMIC_BRIDGE_LIMITS.maxTimeoutMs) {
      throw new AcademicBridgeError("INVALID_ACADEMIC_TIMEOUT", `timeout_ms debe ser un entero entre ${ACADEMIC_BRIDGE_LIMITS.minTimeoutMs} y ${ACADEMIC_BRIDGE_LIMITS.maxTimeoutMs}.`);
    }
    timeoutMs = value;
  }
  return { query, providers, limitPerProvider, timeoutMs };
}

/** Búsqueda federada con aislamiento por proveedor; un fallo no borra los éxitos. */
export async function searchAcademicSources(raw: unknown, deps: AcademicBridgeDeps = {}): Promise<AcademicSearchResult> {
  const input = parseAcademicSearchInput(raw);
  const now = deps.now ?? (() => new Date());
  const startedAt = now().toISOString();
  const resolved: Required<Pick<AcademicBridgeDeps, "fetchImpl" | "env" | "now">> = {
    fetchImpl: deps.fetchImpl ?? fetch,
    env: deps.env ?? process.env,
    now,
  };
  const depsWithDefaults: AcademicBridgeDeps = {
    ...deps,
    fetchImpl: resolved.fetchImpl,
    env: resolved.env,
    now,
  };
  const settled = await Promise.all(input.providers.map(async (providerId): Promise<{ report: AcademicProviderReport; records: AcademicBridgeRecord[] }> => {
    const descriptor = providerById(providerId);
    const providerStarted = Date.now();
    const empty = (status: AcademicProviderReport["status"], errorCode?: string): { report: AcademicProviderReport; records: AcademicBridgeRecord[] } => ({
      report: {
        id: providerId,
        status,
        access: descriptor.access,
        endpointHost: descriptor.endpointHost,
        count: 0,
        durationMs: Math.max(0, Date.now() - providerStarted),
        ...(errorCode ? { errorCode } : {}),
      },
      records: [],
    });
    try {
      let drafts: RecordDraft[];
      if (LITERARY_DELEGATES.includes(providerId)) {
        drafts = await searchViaLiteraryEngine(providerId as "zenodo" | "figshare" | "github", input.query, input.limitPerProvider, input.timeoutMs, depsWithDefaults);
      } else {
        drafts = await PROVIDER_EXECUTORS[providerId as DirectAcademicProviderId](input.query, input.limitPerProvider, input.timeoutMs, resolved);
      }
      const retrievedAt = now().toISOString();
      const endpoint = `https://${descriptor.endpointHost}`;
      const records: AcademicBridgeRecord[] = [];
      const seen = new Set<string>();
      for (const draft of drafts.slice(0, input.limitPerProvider)) {
        const record = buildRecord(providerId, endpoint, draft, retrievedAt);
        if (!record) continue;
        const key = record.doi ? `doi:${record.doi.toLowerCase()}` : record.recordId;
        if (seen.has(key)) continue;
        seen.add(key);
        records.push(record);
      }
      return {
        report: {
          id: providerId,
          status: "COMPLETED",
          access: descriptor.access,
          endpointHost: descriptor.endpointHost,
          count: records.length,
          durationMs: Math.max(0, Date.now() - providerStarted),
        },
        records,
      };
    } catch (error) {
      if (error instanceof AcademicProviderError) {
        const status = error.code === "UNCONFIGURED" ? "UNCONFIGURED" : error.code === "PROVIDER_URL_BLOCKED" ? "BLOCKED" : "FAILED";
        return empty(status, error.code);
      }
      return empty("FAILED", "PROVIDER_UNEXPECTED_ERROR");
    }
  }));

  const records: AcademicBridgeRecord[] = [];
  const seenRecords = new Set<string>();
  for (const entry of settled) {
    for (const record of entry.records) {
      if (records.length >= ACADEMIC_BRIDGE_LIMITS.maxTotalRecords) break;
      const key = record.doi ? `doi:${record.doi.toLowerCase()}` : record.recordId;
      if (seenRecords.has(key)) continue;
      seenRecords.add(key);
      records.push(record);
    }
    if (records.length >= ACADEMIC_BRIDGE_LIMITS.maxTotalRecords) break;
  }
  const providerResults = settled.map((entry) => entry.report);
  const completed = providerResults.filter((entry) => entry.status === "COMPLETED").map((entry) => entry.id);
  const status: AcademicSearchResult["status"] = completed.length === input.providers.length
    ? "COMPLETED"
    : completed.length > 0 ? "PARTIAL" : "FAILED";
  return {
    schema: ACADEMIC_BRIDGE_SCHEMA,
    status,
    verification: ACADEMIC_BRIDGE_VERIFICATION,
    query: input.query,
    startedAt,
    completedAt: now().toISOString(),
    providersPlanned: input.providers,
    providersCompleted: completed,
    providerResults,
    records,
    limits: ACADEMIC_BRIDGE_LIMITS,
    boundaries: [
      "Metadatos públicos o autorizados por el operador; contenido no verificado ni revisado por pares en esta capa.",
      "No entrena modelos, no descarga textos completos y no certifica identidades, DOIs ni indexaciones.",
      "Proveedores con credencial no configurada se reportan UNCONFIGURED sin realizar peticiones.",
      "Un resultado FAILED/PARTIAL no equivale a ausencia de literatura sobre el tema.",
    ],
  };
}

/** Estado declarativo del registro (sin exponer credenciales). */
export function describeAcademicProviders(env: Env = process.env) {
  return {
    schema: ACADEMIC_BRIDGE_SCHEMA,
    verification: ACADEMIC_BRIDGE_VERIFICATION,
    providers: ACADEMIC_PROVIDERS.map((provider) => ({
      ...provider,
      configured: provider.credentialEnv ? Boolean(env[provider.credentialEnv]?.trim()) : true,
    })),
    limits: ACADEMIC_BRIDGE_LIMITS,
    boundaries: [
      "configured=true sólo indica presencia de variable de entorno o acceso público; no prueba que el proveedor responda ni que el token sea válido.",
      "La verificación real de cada destino requiere ejecutar una búsqueda con red y revisar la respuesta.",
    ],
  };
}

export function parseOrcidWorksInput(raw: unknown): { orcidId: string } {
  if (!isRecord(raw) || typeof raw.orcid_id !== "string") {
    throw new AcademicBridgeError("INVALID_ORCID_ID", "orcid_id es obligatorio.");
  }
  const orcidId = raw.orcid_id.trim().toUpperCase();
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(orcidId)) {
    throw new AcademicBridgeError("INVALID_ORCID_ID", "orcid_id debe tener el formato 0000-0000-0000-0000.");
  }
  return { orcidId };
}

export interface OrcidWorksResult {
  readonly schema: typeof ACADEMIC_BRIDGE_SCHEMA;
  readonly verification: typeof ACADEMIC_BRIDGE_VERIFICATION;
  readonly orcidId: string;
  readonly status: "COMPLETED" | "FAILED";
  readonly errorCode?: string;
  readonly count: number;
  readonly records: readonly AcademicBridgeRecord[];
  readonly boundaries: readonly string[];
}

/** Lectura pública de trabajos declarados por un ORCID iD. */
export async function fetchOrcidWorks(raw: unknown, deps: AcademicBridgeDeps = {}): Promise<OrcidWorksResult> {
  const { orcidId } = parseOrcidWorksInput(raw);
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? (() => new Date());
  const baseBounds = [
    "Los trabajos son declaraciones del perfil ORCID consultado; esta capa no verifica autoría, DOI ni revisión.",
    "No se solicitan ni devuelven correos, nombres alternativos ni datos de contacto.",
  ];
  try {
    const url = new URL(`https://pub.orcid.org/v3.0/${orcidId}/works`);
    const payload = await fetchJson(fetchImpl, url, ACADEMIC_BRIDGE_LIMITS.defaultTimeoutMs, { headers: { accept: "application/json" } });
    const groups = firstArrayProperty(payload, ["group"]);
    if (!groups) throw new AcademicProviderError("INVALID_RESPONSE", "ORCID no devolvió la lista de trabajos.");
    const retrievedAt = now().toISOString();
    const endpoint = "https://pub.orcid.org";
    const drafts: RecordDraft[] = [];
    for (const group of groups) {
      if (drafts.length >= 50) break;
      if (!isRecord(group) || !Array.isArray(group["work-summary"])) continue;
      for (const summary of group["work-summary"]) {
        if (drafts.length >= 50) break;
        if (!isRecord(summary)) continue;
        const putCode = summary["put-code"];
        const titleValue = isRecord(summary.title) && isRecord(summary.title.title) ? summary.title.title.value : undefined;
        const title = cleanText(titleValue, 2_000);
        const id = putCode !== undefined && putCode !== null ? `orcid-work:${orcidId}:${String(putCode)}` : undefined;
        if (!id || !title) continue;
        let doi: string | undefined;
        if (isRecord(summary["external-ids"]) && Array.isArray(summary["external-ids"]["external-id"])) {
          const ids = summary["external-ids"]["external-id"] as unknown[];
          const doiEntry = ids.find((entry) => isRecord(entry) && entry["external-id-type"] === "doi" && typeof entry["external-id-value"] === "string");
          if (isRecord(doiEntry) && typeof doiEntry["external-id-value"] === "string") doi = doiEntry["external-id-value"];
        }
        const pubDate = isRecord(summary["publication-date"]) ? summary["publication-date"] : null;
        let publishedAt: string | undefined;
        if (pubDate && isRecord(pubDate.year) && typeof pubDate.year.value === "string") {
          const year = Number(pubDate.year.value);
          const month = pubDate.month && typeof pubDate.month === "object" && "value" in pubDate.month && typeof (pubDate.month as { value?: unknown }).value === "string" ? Number((pubDate.month as { value: string }).value) : 1;
          const day = pubDate.day && typeof pubDate.day === "object" && "value" in pubDate.day && typeof (pubDate.day as { value?: unknown }).value === "string" ? Number((pubDate.day as { value: string }).value) : 1;
          if (Number.isInteger(year) && year >= 1000 && year <= 3000) {
            const date = new Date(Date.UTC(year, Number.isInteger(month) && month >= 1 && month <= 12 ? month - 1 : 0, Number.isInteger(day) && day >= 1 && day <= 31 ? day : 1));
            publishedAt = date.toISOString();
          }
        }
        drafts.push({
          providerRecordId: id,
          title,
          publishedAt,
          doi,
          url: safeDoi(doi) ? `https://doi.org/${safeDoi(doi)}` : `https://orcid.org/${orcidId}`,
          resourceType: typeof summary.type === "string" ? summary.type : "work",
        });
      }
    }
    const records = drafts.flatMap((draft) => {
      const record = buildRecord("orcid", endpoint, draft, retrievedAt);
      return record ? [record] : [];
    });
    return { schema: ACADEMIC_BRIDGE_SCHEMA, verification: ACADEMIC_BRIDGE_VERIFICATION, orcidId, status: "COMPLETED", count: records.length, records, boundaries: baseBounds };
  } catch (error) {
    const errorCode = error instanceof AcademicProviderError ? error.code : "PROVIDER_UNEXPECTED_ERROR";
    return { schema: ACADEMIC_BRIDGE_SCHEMA, verification: ACADEMIC_BRIDGE_VERIFICATION, orcidId, status: "FAILED", errorCode, count: 0, records: [], boundaries: baseBounds };
  }
}
