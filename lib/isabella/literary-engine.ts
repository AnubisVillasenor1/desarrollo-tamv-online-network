import { z } from "zod";
import { createHash } from "node:crypto";

export const LITERARY_ENGINE_VERSION = "2.0.0";
export const MAX_QUERY_LENGTH = 1_000;
export const MAX_RESULTS_PER_PROVIDER = 25;
export const MAX_PROVIDER_RESPONSE_BYTES = 2 * 1024 * 1024;
export const DEFAULT_TIMEOUT_MS = 8_000;

export const literaryProviderSchema = z.enum(["zenodo", "figshare", "crossref", "arxiv", "github"]);
export type LiteraryProvider = z.infer<typeof literaryProviderSchema>;
export type RetrievalStatus = "COMPLETED" | "PARTIAL" | "FAILED" | "BLOCKED";
export type EvidenceRelation = "supports" | "contradicts" | "mentions" | "irrelevant" | "undetermined";

export interface LiteraryRecord {
  recordId: string;
  provider: LiteraryProvider;
  providerRecordId: string;
  title: string;
  abstract?: string;
  authors: string[];
  publishedAt?: string;
  doi?: string;
  url?: string;
  resourceType?: string;
  version?: string;
  retrievedAt: string;
  provenance: {
    provider: LiteraryProvider;
    endpoint: string;
    retrievedAt: string;
    metadataDigestSha256: string;
  };
}

export interface ProviderResult {
  provider: LiteraryProvider;
  status: "COMPLETED" | "FAILED" | "BLOCKED";
  records: LiteraryRecord[];
  durationMs: number;
  errorCode?: string;
}

export interface FederatedSearchResult {
  schemaVersion: "isabella.lit.search.v1";
  executionId: string;
  query: string;
  status: RetrievalStatus;
  startedAt: string;
  completedAt: string;
  providersPlanned: LiteraryProvider[];
  providersCompleted: LiteraryProvider[];
  records: LiteraryRecord[];
  providerResults: ProviderResult[];
}

export class LiteraryEngineError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "LiteraryEngineError";
    this.code = code;
  }
}

function assertQuery(query: unknown): asserts query is string {
  if (typeof query !== "string" || query.trim().length < 2 || query.length > MAX_QUERY_LENGTH) {
    throw new LiteraryEngineError("QUERY_INVALID", `query debe contener entre 2 y ${MAX_QUERY_LENGTH} caracteres.`);
  }
}

function assertProvider(provider: unknown): asserts provider is LiteraryProvider {
  if (!literaryProviderSchema.safeParse(provider).success) {
    throw new LiteraryEngineError("PROVIDER_UNSUPPORTED", "El proveedor no está habilitado en el registro del motor.");
  }
}

function canonicalize(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj).sort().map((key) => `${JSON.stringify(key)}:${canonicalize(obj[key])}`).join(",")}}`;
}

export function sha256(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

export function sha512(value: string | Uint8Array): string {
  return createHash("sha512").update(value).digest("hex");
}

function metadataDigest(value: unknown): string {
  return sha256(canonicalize(value));
}

function safeIso(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function cleanText(value: unknown, max = 30_000): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : undefined;
}

function record(
  provider: LiteraryProvider,
  endpoint: string,
  raw: unknown,
  normalized: Omit<LiteraryRecord, "recordId" | "provider" | "providerRecordId" | "retrievedAt" | "provenance"> & { providerRecordId: string },
  retrievedAt: string,
): LiteraryRecord {
  const providerRecordId = normalized.providerRecordId.trim();
  if (!providerRecordId || providerRecordId.length > 512) {
    throw new LiteraryEngineError("PROVIDER_INVALID_RECORD", "Identificador de registro inválido.");
  }
  const digestInput = { ...normalized, provider, endpoint, providerRecordId };
  return {
    recordId: `${provider}:${sha256(providerRecordId).slice(0, 24)}`,
    provider,
    providerRecordId,
    title: normalized.title.trim().slice(0, 2_000) || "Untitled record",
    ...(normalized.abstract ? { abstract: normalized.abstract.slice(0, 30_000) } : {}),
    authors: normalized.authors.slice(0, 100),
    ...(normalized.publishedAt ? { publishedAt: normalized.publishedAt } : {}),
    ...(normalized.doi ? { doi: normalized.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim() } : {}),
    ...(normalized.url ? { url: normalized.url } : {}),
    ...(normalized.resourceType ? { resourceType: normalized.resourceType } : {}),
    ...(normalized.version ? { version: normalized.version } : {}),
    retrievedAt,
    provenance: {
      provider,
      endpoint,
      retrievedAt,
      metadataDigestSha256: metadataDigest({ raw, normalized: digestInput }),
    },
  };
}

async function readBoundedResponse(response: Response): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_PROVIDER_RESPONSE_BYTES) {
    await response.body?.cancel().catch(() => undefined);
    throw new LiteraryEngineError("PROVIDER_RESPONSE_TOO_LARGE", "El proveedor excedió el límite de respuesta.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_PROVIDER_RESPONSE_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new LiteraryEngineError("PROVIDER_RESPONSE_TOO_LARGE", "El proveedor excedió el límite de respuesta.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new LiteraryEngineError("PROVIDER_INVALID_ENCODING", "Respuesta no válida en UTF-8.");
  }
}

async function requestText(url: URL, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<string> {
  const allowedHosts = new Set([
    "zenodo.org", "api.figshare.com", "api.crossref.org", "export.arxiv.org", "api.github.com",
  ]);
  if (url.protocol !== "https:" || !allowedHosts.has(url.hostname) || url.username || url.password) {
    throw new LiteraryEngineError("PROVIDER_URL_BLOCKED", "Destino de proveedor bloqueado por política de red.");
  }
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: "application/json, application/atom+xml, application/xml;q=0.9",
        "user-agent": "TAMV-Isabella-Literary-Engine/2.0 (+https://tamv.online)",
        ...(init.headers ?? {}),
      },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      throw new LiteraryEngineError(response.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_HTTP_ERROR",
        `El proveedor respondió HTTP ${response.status}.`);
    }
    return await readBoundedResponse(response);
  } catch (error) {
    if (error instanceof LiteraryEngineError) throw error;
    const name = error instanceof Error ? error.name : "";
    throw new LiteraryEngineError(name === "TimeoutError" || name === "AbortError" ? "PROVIDER_TIMEOUT" : "PROVIDER_NETWORK_ERROR",
      name === "TimeoutError" || name === "AbortError" ? "El proveedor excedió el tiempo máximo." : "No fue posible contactar al proveedor.");
  }
}

// Preserve additional provider fields for the raw metadata digest, but validate
// every field consumed by the normalizers before interpreting a result.
const textField = z.string().max(100_000).nullish();
const identifier = z.union([z.int().positive(), z.string().min(1).max(512)]);
const publicLink = z.string().max(2048).refine(value => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
}).nullish();
const author = z.looseObject({ given: textField, family: textField, name: textField, full_name: textField });
const authors = z.array(author).max(5000).nullish();
const dateField = z.looseObject({
  "date-parts": z.array(z.array(z.int().min(1).max(9999)).min(1).max(3)).max(2),
}).nullish();
const crossref = z.looseObject({
  DOI: z.string().max(512).regex(/^10\.\d{4,9}\/[^\s<>]+$/i), URL: publicLink,
  title: z.array(z.string()).nullish(), author: authors, published: dateField, created: dateField,
  abstract: textField, type: textField,
});
const zenodo = z.looseObject({
  id: identifier, doi: textField, links: z.looseObject({ html: publicLink }).nullish(),
  metadata: z.looseObject({
    title: textField, description: textField, creators: authors, publication_date: textField,
    resource_type: z.looseObject({ type: textField }).nullish(), version: textField,
  }),
});
const figshare = z.looseObject({
  id: identifier, title: textField, description: textField, authors, published_date: textField,
  created_date: textField, doi: textField, url_public_html: publicLink,
});
const github = z.looseObject({
  id: identifier, full_name: textField, description: textField, created_at: textField,
  html_url: publicLink, owner: z.looseObject({ login: textField }).nullish(), default_branch: textField,
});

function parseJson<T>(text: string, schema: z.ZodType<T>): T {
  let raw: unknown;
  try { raw = JSON.parse(text); }
  catch { throw new LiteraryEngineError("PROVIDER_INVALID_JSON", "El proveedor devolvió JSON inválido."); }
  const result = schema.safeParse(raw);
  if (!result.success) throw new LiteraryEngineError("PROVIDER_INVALID_RECORD", "Metadatos de proveedor inválidos.");
  return result.data;
}

function crossrefRecord(item: z.infer<typeof crossref>, endpoint: string, retrievedAt: string) {
  const parts = item.published?.["date-parts"][0] ?? item.created?.["date-parts"][0];
  let publishedAt: string | undefined;
  if (parts) {
    const [year, month = 1, day = 1] = parts;
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new LiteraryEngineError("PROVIDER_INVALID_RECORD", "Fecha de publicación inválida.");
    }
    publishedAt = date.toISOString();
  }
  return record("crossref", endpoint, item, {
    providerRecordId: item.DOI, title: cleanText(item.title?.[0], 2_000) ?? "Untitled record",
    abstract: cleanText(item.abstract),
    authors: (item.author ?? []).map(a => [a.given, a.family].filter(Boolean).join(" ") || a.name || "").filter(Boolean),
    publishedAt, doi: item.DOI, url: item.URL ?? undefined, resourceType: item.type ?? undefined,
  }, retrievedAt);
}

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function xmlTag(xml: string, tag: string): string | undefined {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i"));
  return match ? decodeXml(match[1].replace(/<[^>]+>/g, " ")) : undefined;
}

async function searchZenodo(query: string, limit: number, timeoutMs: number): Promise<{ records: LiteraryRecord[]; endpoint: string }> {
  const url = new URL("https://zenodo.org/api/records");
  url.searchParams.set("q", query);
  url.searchParams.set("size", String(limit));
  const endpoint = url.origin + url.pathname;
  const items = parseJson(await requestText(url, {}, timeoutMs),
    z.object({ hits: z.object({ hits: z.array(zenodo).max(limit) }) })).hits.hits;
  const retrievedAt = new Date().toISOString();
  return { endpoint, records: items.map((item) => {
    const meta = item.metadata;
    return record("zenodo", endpoint, item, {
      providerRecordId: String(item.id),
      title: cleanText(meta.title, 2_000) ?? "Untitled record",
      abstract: cleanText(meta.description),
      authors: Array.isArray(meta.creators) ? meta.creators.map((a) => String(a.name ?? "")).filter(Boolean) : [],
      publishedAt: safeIso(meta.publication_date),
      doi: typeof item.doi === "string" ? item.doi : undefined,
      url: typeof item.links?.html === "string" ? item.links.html : undefined,
      resourceType: typeof meta.resource_type?.type === "string" ? meta.resource_type.type : undefined,
      version: typeof meta.version === "string" ? meta.version : undefined,
    }, retrievedAt);
  }) };
}

async function searchFigshare(query: string, limit: number, timeoutMs: number): Promise<{ records: LiteraryRecord[]; endpoint: string }> {
  const url = new URL("https://api.figshare.com/v2/articles/search");
  const endpoint = url.origin + url.pathname;
  const items = parseJson(await requestText(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ search_for: query, limit }),
  }, timeoutMs), z.array(figshare).max(limit));
  const retrievedAt = new Date().toISOString();
  return { endpoint, records: items.map((item) => record("figshare", endpoint, item, {
    providerRecordId: String(item.id ?? ""),
    title: cleanText(item.title, 2_000) ?? "Untitled record",
    abstract: cleanText(item.description),
    authors: Array.isArray(item.authors) ? item.authors.map((a) => String(a.full_name ?? a.name ?? "")).filter(Boolean) : [],
    publishedAt: safeIso(item.published_date ?? item.created_date),
    doi: typeof item.doi === "string" ? item.doi : undefined,
    url: typeof item.url_public_html === "string" ? item.url_public_html : undefined,
    resourceType: "article",
  }, retrievedAt)) };
}

async function searchCrossref(query: string, limit: number, timeoutMs: number): Promise<{ records: LiteraryRecord[]; endpoint: string }> {
  const url = new URL("https://api.crossref.org/works");
  url.searchParams.set("query.bibliographic", query);
  url.searchParams.set("rows", String(limit));
  const endpoint = url.origin + url.pathname;
  const items = parseJson(await requestText(url, {}, timeoutMs),
    z.object({ message: z.object({ items: z.array(crossref).max(limit) }) })).message.items;
  const retrievedAt = new Date().toISOString();
  return { endpoint, records: items.map(item => crossrefRecord(item, endpoint, retrievedAt)) };
}

async function searchArxiv(query: string, limit: number, timeoutMs: number): Promise<{ records: LiteraryRecord[]; endpoint: string }> {
  const url = new URL("https://export.arxiv.org/api/query");
  url.searchParams.set("search_query", `all:${query.replace(/[\r\n]/g, " ").slice(0, 500)}`);
  url.searchParams.set("start", "0");
  url.searchParams.set("max_results", String(limit));
  const endpoint = url.origin + url.pathname;
  const xml = await requestText(url, {}, timeoutMs);
  if (!/<feed(?:\s[^>]*)?>[\s\S]*<\/feed>\s*$/.test(xml)) {
    throw new LiteraryEngineError("PROVIDER_INVALID_RECORD", "Respuesta Atom inválida.");
  }
  const entries = xml.match(/<entry(?:\s[^>]*)?>[\s\S]*?<\/entry>/gi) ?? [];
  const retrievedAt = new Date().toISOString();
  return { endpoint, records: entries.slice(0, limit).map((entry) => {
    const id = xmlTag(entry, "id") ?? "";
    const title = xmlTag(entry, "title") ?? "Untitled record";
    const doi = xmlTag(entry, "arxiv:doi") ?? undefined;
    const published = xmlTag(entry, "published");
    const authorMatches = [...entry.matchAll(/<author(?:\s[^>]*)?>[\s\S]*?<name(?:\s[^>]*)?>([\s\S]*?)<\/name>[\s\S]*?<\/author>/gi)];
    return record("arxiv", endpoint, entry, {
      providerRecordId: id,
      title: cleanText(title, 2_000) ?? "Untitled record",
      abstract: cleanText(xmlTag(entry, "summary")),
      authors: authorMatches.map((m) => decodeXml(m[1].replace(/<[^>]+>/g, " "))).filter(Boolean),
      publishedAt: safeIso(published),
      doi,
      url: /^https:\/\/arxiv\.org\//.test(id) ? id : undefined,
      resourceType: "preprint",
    }, retrievedAt);
  }) };
}

/** Resuelve un DOI mediante Crossref y verifica que el DOI devuelto coincida con el solicitado. */
export async function resolveDoi(doiInput: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<LiteraryRecord> {
  if (typeof doiInput !== "string" || doiInput.length > 512) {
    throw new LiteraryEngineError("DOI_INVALID", "El DOI es inválido.");
  }
  const doi = doiInput.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
  if (!/^10\.\d{4,9}\/\S+$/i.test(doi) || /[\s<>]/.test(doi)) {
    throw new LiteraryEngineError("DOI_INVALID", "El identificador no cumple el formato DOI esperado.");
  }
  if (!Number.isFinite(timeoutMs) || doi.split("/").some(part => part === "." || part === "..")) {
    throw new LiteraryEngineError("DOI_INVALID", "Solicitud DOI inválida.");
  }
  const timeout = Math.max(500, Math.min(20_000, Math.floor(timeoutMs)));
  const url = new URL(`https://api.crossref.org/works/${doi.split("/").map(encodeURIComponent).join("/")}`);
  const endpoint = url.origin + "/works/{doi}";
  const { message: item } = parseJson(await requestText(url, {}, timeout), z.object({ message: crossref }));
  const returnedDoi = typeof item?.DOI === "string" ? item.DOI : "";
  if (!returnedDoi || returnedDoi.toLowerCase() !== doi.toLowerCase()) {
    throw new LiteraryEngineError("DOI_MISMATCH", "Crossref no devolvió una coincidencia exacta para el DOI solicitado.");
  }
  return crossrefRecord(item, endpoint, new Date().toISOString());
}

async function searchGitHub(query: string, limit: number, timeoutMs: number): Promise<{ records: LiteraryRecord[]; endpoint: string }> {
  const url = new URL("https://api.github.com/search/repositories");
  url.searchParams.set("q", query);
  url.searchParams.set("per_page", String(limit));
  url.searchParams.set("sort", "updated");
  const endpoint = url.origin + url.pathname;
  const { items } = parseJson(await requestText(url, { headers: { accept: "application/vnd.github+json" } }, timeoutMs),
    z.object({ items: z.array(github).max(limit) }));
  const retrievedAt = new Date().toISOString();
  return { endpoint, records: items.map((item) => record("github", endpoint, item, {
    providerRecordId: String(item.full_name ?? item.id ?? ""),
    title: cleanText(item.full_name, 2_000) ?? "Untitled repository",
    abstract: cleanText(item.description),
    authors: typeof item.owner?.login === "string" ? [item.owner.login] : [],
    publishedAt: safeIso(item.created_at),
    url: typeof item.html_url === "string" ? item.html_url : undefined,
    resourceType: "repository",
    version: typeof item.default_branch === "string" ? item.default_branch : undefined,
  }, retrievedAt)) };
}

const PROVIDERS: Record<LiteraryProvider, (query: string, limit: number, timeoutMs: number) => Promise<{records: LiteraryRecord[]; endpoint: string}>> = {
  zenodo: searchZenodo,
  figshare: searchFigshare,
  crossref: searchCrossref,
  arxiv: searchArxiv,
  github: searchGitHub,
};

/** Búsqueda federada real; los fallos por proveedor se devuelven como estado parcial, no como cero resultados silencioso. */
export async function searchLiterature(input: {
  query: string;
  providers?: LiteraryProvider[];
  limit?: number;
  timeoutMs?: number;
  executionId?: string;
}): Promise<FederatedSearchResult> {
  assertQuery(input.query);
  const providers = input.providers?.length ? [...new Set(input.providers)] : literaryProviderSchema.options;
  providers.forEach(assertProvider);
  if (!Number.isFinite(input.limit ?? 10) || !Number.isFinite(input.timeoutMs ?? DEFAULT_TIMEOUT_MS)) {
    throw new LiteraryEngineError("INVALID_SEARCH_LIMIT", "Límite de búsqueda inválido.");
  }
  const limit = Math.max(1, Math.min(MAX_RESULTS_PER_PROVIDER, Math.floor(input.limit ?? 10)));
  const timeoutMs = Math.max(500, Math.min(20_000, Math.floor(input.timeoutMs ?? DEFAULT_TIMEOUT_MS)));
  const startedAt = new Date().toISOString();
  const settled = await Promise.all(providers.map(async (provider): Promise<ProviderResult> => {
    const providerStarted = Date.now();
    try {
      const result = await PROVIDERS[provider](input.query.trim(), limit, timeoutMs);
      return { provider, status: "COMPLETED", records: result.records, durationMs: Date.now() - providerStarted };
    } catch (error) {
      const code = error instanceof LiteraryEngineError ? error.code : "PROVIDER_UNEXPECTED_ERROR";
      return { provider, status: code === "PROVIDER_URL_BLOCKED" ? "BLOCKED" : "FAILED", records: [], durationMs: Date.now() - providerStarted, errorCode: code };
    }
  }));
  const records = settled.flatMap((result) => result.records);
  const completed = settled.filter((result) => result.status === "COMPLETED").map((result) => result.provider);
  const status: RetrievalStatus = completed.length === providers.length ? "COMPLETED" : completed.length > 0 ? "PARTIAL" : "FAILED";
  const unique = new Map<string, LiteraryRecord>();
  for (const item of records) {
    const key = item.doi ? `doi:${item.doi.toLowerCase()}` : item.url ? `url:${item.url.toLowerCase()}` : item.recordId;
    if (!unique.has(key)) unique.set(key, item);
  }
  const completedAt = new Date().toISOString();
  return {
    schemaVersion: "isabella.lit.search.v1",
    executionId: input.executionId ?? `lit-${sha256(`${startedAt}:${input.query}`).slice(0, 20)}`,
    query: input.query.trim(),
    status,
    startedAt,
    completedAt,
    providersPlanned: providers,
    providersCompleted: completed,
    records: [...unique.values()],
    providerResults: settled,
  };
}

export interface EvidenceAnchor {
  documentId: string;
  documentHashSha512: string;
  extractionVersion: string;
  startOffset: number;
  endOffset: number;
  quoteText: string;
  quoteHashSha256: string;
  location?: { page?: number; section?: string; paragraph?: number };
}

export function createEvidenceAnchor(input: {
  documentId: string;
  documentText: string;
  quoteText: string;
  extractionVersion: string;
  location?: EvidenceAnchor["location"];
}): EvidenceAnchor {
  if (!input.documentId.trim() || !input.extractionVersion.trim()) throw new LiteraryEngineError("EVIDENCE_ID_REQUIRED", "documentId y extractionVersion son obligatorios.");
  if (!input.documentText || input.documentText.length > 10_000_000) throw new LiteraryEngineError("DOCUMENT_TEXT_INVALID", "El texto documental está vacío o excede 10 MB de caracteres.");
  if (!input.quoteText.trim() || input.quoteText.length > 20_000) throw new LiteraryEngineError("QUOTE_INVALID", "El fragmento está vacío o excede el límite permitido.");
  const startOffset = input.documentText.indexOf(input.quoteText);
  if (startOffset < 0) throw new LiteraryEngineError("QUOTE_NOT_FOUND", "El fragmento exacto no existe en la representación documental indicada.");
  const endOffset = startOffset + input.quoteText.length;
  return {
    documentId: input.documentId,
    documentHashSha512: sha512(input.documentText),
    extractionVersion: input.extractionVersion,
    startOffset,
    endOffset,
    quoteText: input.quoteText,
    quoteHashSha256: sha256(input.quoteText),
    ...(input.location ? { location: input.location } : {}),
  };
}

export function verifyEvidenceAnchor(documentText: string, anchor: EvidenceAnchor): boolean {
  if (!documentText || sha512(documentText) !== anchor.documentHashSha512) return false;
  if (!Number.isInteger(anchor.startOffset) || !Number.isInteger(anchor.endOffset) || anchor.startOffset < 0 || anchor.endOffset <= anchor.startOffset) return false;
  const quote = documentText.slice(anchor.startOffset, anchor.endOffset);
  return quote === anchor.quoteText && sha256(quote) === anchor.quoteHashSha256;
}

export interface ClaimAssessment {
  claimId: string;
  evidenceId: string;
  relation: EvidenceRelation;
  method: "deterministic";
  rationale: string;
  verifiedScientificTruth: false;
  assessedAt: string;
}

/** Solo detecta coincidencia literal; nunca eleva automáticamente una coincidencia a verdad científica. */
export function assessClaimAgainstQuote(input: { claimId: string; evidenceId: string; claim: string; quoteText: string }): ClaimAssessment {
  if (!input.claimId.trim() || !input.evidenceId.trim() || !input.claim.trim() || !input.quoteText.trim()) {
    throw new LiteraryEngineError("ASSESSMENT_INPUT_INVALID", "claimId, evidenceId, claim y quoteText son obligatorios.");
  }
  const normalizedClaim = input.claim.toLocaleLowerCase().replace(/\s+/g, " ").trim();
  const normalizedQuote = input.quoteText.toLocaleLowerCase().replace(/\s+/g, " ").trim();
  const literal = normalizedQuote.includes(normalizedClaim);
  return {
    claimId: input.claimId,
    evidenceId: input.evidenceId,
    relation: literal ? "supports" : "undetermined",
    method: "deterministic",
    rationale: literal
      ? "Coincidencia literal exacta detectada. Esto verifica presencia textual, no la verdad científica ni la suficiencia del contexto."
      : "No hay coincidencia literal exacta. Se requiere evaluación contextual; no se infiere soporte ni contradicción.",
    verifiedScientificTruth: false,
    assessedAt: new Date().toISOString(),
  };
}

export interface ResearchLedgerEvent {
  schemaVersion: "isabella.research-ledger.event.v1";
  eventId: string;
  sequence: number;
  sessionId: string;
  eventType: string;
  occurredAt: string;
  actorId: string;
  resourceId?: string;
  payloadHashSha256: string;
  previousEventHashSha256: string | null;
  eventHashSha256: string;
}

function eventDigest(event: Omit<ResearchLedgerEvent, "eventHashSha256">): string {
  return sha256(canonicalize(event));
}

export function verifyResearchLedger(events: ResearchLedgerEvent[]): { valid: boolean; eventCount: number; errorCode?: string } {
  let previous: string | null = null;
  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    if (event.schemaVersion !== "isabella.research-ledger.event.v1" || event.sequence !== i + 1) return { valid: false, eventCount: i, errorCode: "LEDGER_SEQUENCE_INVALID" };
    if (event.previousEventHashSha256 !== previous) return { valid: false, eventCount: i, errorCode: "LEDGER_PREVIOUS_HASH_MISMATCH" };
    const { eventHashSha256, ...unsigned } = event;
    if (eventDigest(unsigned) !== eventHashSha256) return { valid: false, eventCount: i, errorCode: "LEDGER_EVENT_HASH_MISMATCH" };
    previous = eventHashSha256;
  }
  return { valid: true, eventCount: events.length };
}

export function appendResearchLedgerEvent(
  existing: ResearchLedgerEvent[],
  input: { eventId: string; sessionId: string; eventType: string; actorId: string; payload: unknown; resourceId?: string; occurredAt?: string },
): ResearchLedgerEvent[] {
  const verified = verifyResearchLedger(existing);
  if (!verified.valid) throw new LiteraryEngineError(verified.errorCode ?? "LEDGER_INVALID", "No se puede anexar a un ledger cuya cadena no verifica.");
  for (const value of [input.eventId, input.sessionId, input.eventType, input.actorId]) {
    if (typeof value !== "string" || !value.trim() || value.length > 256) throw new LiteraryEngineError("LEDGER_EVENT_INVALID", "Los identificadores del evento son obligatorios y limitados.");
  }
  if (existing.some((event) => event.eventId === input.eventId)) throw new LiteraryEngineError("LEDGER_EVENT_DUPLICATE", "eventId ya existe en el ledger.");
  const occurredAt = input.occurredAt ?? new Date().toISOString();
  if (!Number.isFinite(Date.parse(occurredAt))) throw new LiteraryEngineError("LEDGER_TIMESTAMP_INVALID", "occurredAt no es una fecha válida.");
  const unsigned: Omit<ResearchLedgerEvent, "eventHashSha256"> = {
    schemaVersion: "isabella.research-ledger.event.v1",
    eventId: input.eventId,
    sequence: existing.length + 1,
    sessionId: input.sessionId,
    eventType: input.eventType,
    occurredAt: new Date(occurredAt).toISOString(),
    actorId: input.actorId,
    ...(input.resourceId ? { resourceId: input.resourceId } : {}),
    payloadHashSha256: sha256(canonicalize(input.payload)),
    previousEventHashSha256: existing.at(-1)?.eventHashSha256 ?? null,
  };
  const event: ResearchLedgerEvent = { ...unsigned, eventHashSha256: eventDigest(unsigned) };
  return [...existing, event];
}
