/**
 * Catálogo OpenCode Console desde la fuente oficial, sin tabla hardcodeada.
 *
 * Verificado el 2026-12-18: GET https://opencode.ai/inference/v1/models
 * responde sin clave con `data[]` (id, name, type, limit.context,
 * cost.text.input/output.price por 1M tokens, caché y overrides por
 * contexto, recommended_api). Precios y disponibilidad cambian; por eso el
 * catálogo se lee en runtime con caché corta y, si la fuente cae, solo se
 * sirve la última copia marcada `stale` o se falla cerrado. Nunca se
 * inventan modelos ni precios de respaldo.
 *
 * La clasificación de privacidad NO viene en el endpoint: se toma de la
 * página oficial de modelos Console consultada el 2026-12-18
 * (https://opencode.ai/docs/console/models): retención cero declarada con
 * excepciones para ciertos modelos gratuitos y para APIs de
 * OpenAI/Anthropic/xAI (30 días), Google (hasta 55 días) y Mistral (su
 * política). Todo modelo gratuito no clasificado se trata como desconocido.
 */
import { canonicalDigest } from "../governance/canonical-json.ts";

export const OPENCODE_MODELS_ENDPOINT = "https://opencode.ai/inference/v1/models";
export const OPENCODE_CATALOG_VERIFIED_AT = "2026-12-18";
export const OPENCODE_PRIVACY_SOURCE = "https://opencode.ai/docs/console/models";

export type OpenCodeDataUse =
  | "zero_retention_declared"
  | "retained_30d"
  | "retained_up_to_55d"
  | "retained_provider_policy"
  | "retained_for_improvement"
  | "retained_misuse_review"
  | "unknown";

export interface OpenCodeModelPrice {
  /** USD por 1M tokens de entrada; null si la fuente no lo declara. */
  inputUsdPerMillion: number | null;
  outputUsdPerMillion: number | null;
  cacheReadUsdPerMillion: number | null;
  cacheWriteUsdPerMillion: number | null;
  /** Overrides oficiales por tamaño de contexto (gt = tokens). */
  contextOverrides: Array<{
    gtTokens: number;
    inputUsdPerMillion: number | null;
    outputUsdPerMillion: number | null;
  }>;
}

export interface OpenCodeModel {
  id: string;
  name: string;
  type: string;
  contextTokens: number | null;
  price: OpenCodeModelPrice;
  /** Gratuito solo si entrada y salida cuestan exactamente 0 en la fuente. */
  free: boolean;
  dataUse: OpenCodeDataUse;
  recommendedApi: string | null;
}

export interface OpenCodeCatalog {
  source: typeof OPENCODE_MODELS_ENDPOINT;
  fetchedAt: string;
  stale: boolean;
  models: OpenCodeModel[];
  digest: string;
}

/**
 * Excepciones de privacidad verificadas el 2026-12-18 en la página oficial.
 * Solo clasifica; no fija precios ni disponibilidad.
 */
const FREE_DATA_USE: Readonly<Record<string, OpenCodeDataUse>> = {
  "deepseek-v4.1-flash-free": "zero_retention_declared",
  "hy4-flash-free": "zero_retention_declared",
  "big-pickle": "retained_for_improvement",
  "tidepool-alpha-free": "retained_for_improvement",
  "iceman-free": "retained_for_improvement",
  "flint-v1.1-free": "retained_for_improvement",
  "nemotron-3.5-lightning-free": "retained_for_improvement",
  "nemotron-3.5-super-vl-free": "retained_for_improvement",
  "muse-ember-1.1-free": "retained_30d",
  "subq-savant-1.4-free": "retained_misuse_review",
  // mimo-v2.6-flash-free y jev-1.13-free: la página oficial no declara
  // retención/mejora el 2026-12-18; quedan "unknown" (fail-closed).
};

function paidDataUse(id: string, canonicalId: string | null): OpenCodeDataUse {
  const family = (canonicalId ?? id).toLowerCase();
  if (family.startsWith("anthropic/") || id.startsWith("claude-")) return "retained_30d";
  if (family.startsWith("openai/") || id.startsWith("gpt-")) return "retained_30d";
  if (family.startsWith("xai/") || id.startsWith("grok-")) return "retained_30d";
  if (family.startsWith("google/") || id.startsWith("gemini-")) return "retained_up_to_55d";
  if (family.startsWith("mistral") || id.startsWith("mistral-")) return "retained_provider_policy";
  return "zero_retention_declared";
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>) : {};
}

export function parseOpenCodeCatalog(payload: unknown, fetchedAt: string): OpenCodeCatalog {
  const data = record(payload).data;
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("opencode_catalog: respuesta oficial sin data[]");
  }
  const models: OpenCodeModel[] = [];
  for (const raw of data) {
    const m = record(raw);
    const id = typeof m.id === "string" ? m.id.trim() : "";
    const type = typeof m.type === "string" ? m.type : "";
    if (!id || type !== "chat") continue; // el puente TAMV es de chat/código
    const cost = record(record(m.cost).text);
    const input = record(cost.input);
    const output = record(cost.output);
    const cache = record(input.cache);
    const overrides: OpenCodeModelPrice["contextOverrides"] = [];
    const inOverrides = Array.isArray(input.overrides) ? input.overrides : [];
    const outOverrides = Array.isArray(output.overrides) ? output.overrides : [];
    for (const o of inOverrides) {
      const ov = record(o);
      const gt = num(record(record(ov.when).context).gt);
      if (gt === null) continue;
      const matchingOut = outOverrides
        .map(record)
        .find((x) => num(record(record(x.when).context).gt) === gt);
      overrides.push({
        gtTokens: gt,
        inputUsdPerMillion: num(ov.price),
        outputUsdPerMillion: matchingOut ? num(matchingOut.price) : null,
      });
    }
    const price: OpenCodeModelPrice = {
      inputUsdPerMillion: num(input.price),
      outputUsdPerMillion: num(output.price),
      cacheReadUsdPerMillion: num(cache.read),
      cacheWriteUsdPerMillion: num(cache.write),
      contextOverrides: overrides,
    };
    const free = price.inputUsdPerMillion === 0 && price.outputUsdPerMillion === 0;
    models.push({
      id,
      name: typeof m.name === "string" && m.name.trim() ? m.name : id,
      type,
      contextTokens: num(record(m.limit).context),
      price,
      free,
      dataUse: free
        ? (FREE_DATA_USE[id] ?? "unknown")
        : paidDataUse(id, typeof m.canonical_id === "string" ? m.canonical_id : null),
      recommendedApi: typeof m.recommended_api === "string" ? m.recommended_api : null,
    });
  }
  if (models.length === 0) throw new Error("opencode_catalog: sin modelos chat en la fuente");
  models.sort((a, b) => a.id.localeCompare(b.id));
  return {
    source: OPENCODE_MODELS_ENDPOINT,
    fetchedAt,
    stale: false,
    models,
    digest: canonicalDigest("TAMV-OPENCODE-CATALOG-V1", { fetchedAt, models }),
  };
}

export class OpenCodeCatalogUnavailable extends Error {
  readonly code = "opencode_catalog_unavailable";
  constructor(message: string) { super(message); this.name = "OpenCodeCatalogUnavailable"; }
}

export interface CatalogFetchDeps {
  fetchFn?: typeof fetch;
  now?: () => Date;
  ttlMs?: number;
}

let cache: { catalog: OpenCodeCatalog; expiresMs: number } | null = null;
export function resetOpenCodeCatalogCacheForTests(): void { cache = null; }

export async function getOpenCodeCatalog(deps: CatalogFetchDeps = {}): Promise<OpenCodeCatalog> {
  const now = deps.now ?? (() => new Date());
  const ttlMs = deps.ttlMs ?? 15 * 60_000;
  if (cache && now().getTime() < cache.expiresMs) return cache.catalog;
  const fetchFn = deps.fetchFn ?? fetch;
  try {
    const res = await fetchFn(OPENCODE_MODELS_ENDPOINT, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const catalog = parseOpenCodeCatalog(await res.json(), now().toISOString());
    cache = { catalog, expiresMs: now().getTime() + ttlMs };
    return catalog;
  } catch (error) {
    if (cache) return { ...cache.catalog, stale: true };
    throw new OpenCodeCatalogUnavailable(
      `Catálogo oficial OpenCode no disponible y sin caché: ${error instanceof Error ? error.message : "error"}`,
    );
  }
}

export function findModel(catalog: OpenCodeCatalog, modelId: string): OpenCodeModel | null {
  return catalog.models.find((m) => m.id === modelId) ?? null;
}

/** Un agente gratuito solo puede usar un modelo gratuito en el catálogo vivo. */
export function assertFreeAgentModel(catalog: OpenCodeCatalog, modelId: string): OpenCodeModel {
  const model = findModel(catalog, modelId);
  if (!model) throw new Error(`opencode_free_agent: modelo no presente en catálogo oficial: ${modelId}`);
  if (!model.free) throw new Error(`opencode_free_agent: modelo no gratuito según catálogo oficial: ${modelId}`);
  return model;
}
