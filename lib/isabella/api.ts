/**
 * ISA-API: capa HTTP interna de Isabella.
 *
 * Se monta en `/api/v1/isabella/*`. Es fail-closed: sin token configurado
 * responde 503; sin autorizaciÃ³n 401; sin corpus 503. El modo por defecto es
 * local y determinista. El modelo externo es opcional, se configura aparte y
 * pasa por LUMEN, redacciÃ³n de secretos y auditorÃ­a antes de salir.
 */
import { z } from "zod";
import { parseCorpus } from "./corpus-provenance.ts";
import { MAX_CORPUS_BYTES } from "./corpus-limit.ts";
import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

import { authorizeEvolutionApi } from "../governance/evolution-api-auth.ts";
import { externalInferenceConfigured } from "../api/capabilities.ts";
import { evaluateCapability, resolveCapabilityEnvironment } from "./agent-capability-policy.ts";
import { authorizeIsabellaCapability, type IsabellaGovernanceContext, type IsabellaGovernanceResult } from "../governance/isabella-policy-gate.ts";
import {
  MEMORY_KINDS,
  MEMORY_STATUSES,
  loadOperationalMemory,
  searchOperationalMemory,
  summarizeOperationalMemory,
} from "../operations/memory.ts";
import type { MemoryKind, MemoryStatus } from "../operations/memory.ts";
import { buildMemoryEntry, MemoryStore, verifyMemoryEntry } from "./mnemos.ts";
import { assessOperation, federationMap } from "./federation.ts";
import { runNativeMission } from "./native-mission.ts";
import { appendMissionRecordSmart, getMissionRecordSmart, listMissionRecordsSmart } from "./mission-store.ts";
import { runCognitiveDecision } from "./cognitive/engine.ts";
import { tinaRouteCognitive } from "./cognitive/tina-router.ts";
import { cognitiveDecisionToBookpiEvidence, cognitiveDecisionToBookpiRegistryInput } from "./cognitive/bookpi-adapter.ts";
import { getBookpiEvidenceRegistry } from "./cognitive/bookpi-runtime.ts";
import { getNativeCognitiveCapabilities } from "./cognitive/capabilities.ts";
import { buildIsabellaUnifiedContract } from "./isa-contract.ts";
import { HAAL, PolicyAuthority, EvidenceJournal, detect as detectHAAL } from "./haal/core.ts";
import { haalExecutionToBookpiEvidence } from "./haal/bookpi-adapter.ts";
import { analyzeCandidate } from "../nanolize/harness.ts";
import { findArtifact, searchCorpus } from "./orion.ts";
import { synthesize } from "./sophia.ts";
import { simulate, validateArgusInput } from "./argus.ts";
import { LATIDO_TOY_MAX_STEPS, latidoHealth, latidoToyRun } from "./latido.ts";
import { evaluateAction, routeIntent } from "./lumen.ts";
import { planWorkflow } from "./kernel.ts";
import { kernelInputs, workflowInput } from "./kernel-input.ts";
import { chatWithDeepSeek, chatWithModel, loadDeepSeekConfig, loadModelConfig } from "./model/index.ts";
import { retrieveResearchContext } from "./research-corpus.ts";
import { runIsabellaHypercorePreflight } from "./hypercore-bridge.ts";
import { getIsabellaWiringStatus, orchestrateIsabella } from "./orchestrator.ts";
import {
  LiteraryEngineError,
  assessClaimAgainstQuote,
  createEvidenceAnchor,
  verifyEvidenceAnchor,
  verifyResearchLedger,
} from "./literary-engine.ts";
import type { DeepSeekConfig, ModelChatInput, ModelRuntime } from "./model/index.ts";
import type { EvidenceAnchor, ResearchLedgerEvent } from "./literary-engine.ts";
import {
  AcademicBridgeError,
  describeAcademicProviders,
  fetchOrcidWorks,
  searchAcademicSources,
  type AcademicBridgeDeps,
} from "./academic-bridge.ts";
import type {
  ArgusInput,
  Corpus,
  DataClass,
  ResearchSource,
  SophiaInput,
  TrustLevel,
} from "./types.ts";

type Env = Readonly<Record<string, string | undefined>>;

const MAX_BODY_BYTES = 65_536;

function evidenceRefsRequired(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  if (body.requireEvidence === true) return true;
  return ["choice", "noul"].some((key) => {
    const section = body[key];
    return Boolean(section && typeof section === "object" && !Array.isArray(section)
      && Array.isArray((section as Record<string, unknown>).evidenceIds)
      && ((section as Record<string, unknown>).evidenceIds as unknown[]).length > 0);
  });
}
let _haal: HAAL | null = null;
let _haalKey = "";
let _haalJournalFile = "";
function getHAAL(env: Env): HAAL | null {
  const key = env.HAAL_POLICY_KEY;
  if (!key || key.length < 32) return null;
  const journalFile = env.HAAL_JOURNAL_FILE?.trim() || "";
  if (!_haal || _haalKey !== key || _haalJournalFile !== journalFile) {
    _haal = new HAAL({ authority: new PolicyAuthority(key), journal: new EvidenceJournal({ filePath: journalFile || null }) });
    _haalKey = key;
    _haalJournalFile = journalFile;
  }
  return _haal;
}

const BASE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export interface IsabellaApiOptions {
  env?: Env;
  corpus?: Corpus;
  memory?: MemoryStore;
  now?: () => Date;
  /** Runtime inyectable para pruebas; en producciÃ³n se carga desde el entorno. */
  model?: ModelRuntime;
  /** Inyección para pruebas de red/proveedores del puente académico. */
  academic?: AcademicBridgeDeps;
  /** Inyección para pruebas del backend DeepSeek opcional. */
  deepseek?: { config?: DeepSeekConfig; fetchImpl?: typeof fetch };
  /** Test seam only; production uses the signed LATAMV policy gate. */
  governanceAuthorize?: (method: string, path: readonly string[], env: Env, now: Date) => IsabellaGovernanceResult | null;
  /** Test seam only; production evaluates the registered capability policy. */
  capabilityAuthorize?: typeof evaluateCapability;
  /** Trusted identity derived server-side (e.g. a verified Better Auth session). */
  governanceContext?: IsabellaGovernanceContext;
}

/**
 * CachÃ© del corpus por ruta, con TTL de revalidaciÃ³n e invalidaciÃ³n por
 * mtime+tamaÃ±o. Antes la primera carga ganaba para siempre (y para cualquier
 * `root`): un corpus regenerado en disco nunca se servÃ­a sin reiniciar.
 * Fail-closed: si el archivo cambiÃ³ y la recarga es invÃ¡lida o desapareciÃ³,
 * se devuelve null (503 en las rutas) en vez de servir datos viejos en
 * silencio. Una recarga vÃ¡lida produce objetos nuevos, lo que invalida los
 * Ã­ndices WeakMap de ORION y de respuestas extractivas.
 */
export const CORPUS_CACHE_TTL_MS = 30_000;

const filters = z.array(z.string().trim().min(1).max(512)).min(1).max(32)
  .refine(items => new Set(items).size === items.length);
const orionSearch = z.object({
  query: z.string().trim().min(2).max(2048),
  scopes: filters.optional(),
  tags: filters.optional(),
  limit: z.number().int().min(1).max(20).optional(),
}).strict();

interface CorpusCacheEntry {
  corpus: Corpus;
  mtimeMs: number;
  size: number;
  checkedAtMs: number;
}

const corpusCache = new Map<string, CorpusCacheEntry>();

/** Invalida la cachÃ© del corpus (operaciÃ³n/pruebas); la prÃ³xima carga relee disco. */
export function invalidateCorpusCache(): void {
  corpusCache.clear();
}

function readFileBounded(path: string, maxBytes: number): { raw: string; mtimeMs: number; size: number } | null {
  let fd: number | undefined;
  try {
    fd = openSync(path, "r");
    const st = fstatSync(fd);
    if (!st.isFile() || st.size <= 0 || st.size > maxBytes) return null;
    const buffer = Buffer.allocUnsafe(st.size);
    let offset = 0;
    while (offset < st.size) {
      const read = readSync(fd, buffer, offset, st.size - offset, offset);
      if (read <= 0) break;
      offset += read;
    }
    if (offset !== st.size) return null;
    return { raw: new TextDecoder("utf-8", { fatal: true }).decode(buffer), mtimeMs: st.mtimeMs, size: st.size };
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* ignore close error */ }
    }
  }
}

export function loadCorpus(root = process.cwd(), nowMs = Date.now()): Corpus | null {
  const path = join(root, "data", "isabella", "corpus.json");
  const cached = corpusCache.get(path);
  if (cached && nowMs - cached.checkedAtMs < CORPUS_CACHE_TTL_MS) return cached.corpus;
  const file = readFileBounded(path, MAX_CORPUS_BYTES);
  if (!file) {
    corpusCache.delete(path);
    return null;
  }
  if (cached && cached.mtimeMs === file.mtimeMs && cached.size === file.size) {
    cached.checkedAtMs = nowMs;
    return cached.corpus;
  }
  try {
    const corpus = parseCorpus(JSON.parse(file.raw));
    if (!corpus) {
      corpusCache.delete(path);
      return null;
    }
    corpusCache.set(path, { corpus, mtimeMs: file.mtimeMs, size: file.size, checkedAtMs: nowMs });
    return corpus;
  } catch {
    corpusCache.delete(path);
    return null;
  }
}

function json(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: BASE_HEADERS });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function error(status: number, code: string, detail?: string): Response {
  return json(status, { success: false, error: code, ...(detail ? { detail } : {}) });
}

async function readBody(request: Request, maxBytes = MAX_BODY_BYTES): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  const type = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (type !== "application/json") return { ok: false, response: error(415, "UNSUPPORTED_MEDIA_TYPE") };
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, response: error(413, "REQUEST_TOO_LARGE") };
  }
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, response: error(400, "REQUEST_BODY_UNREADABLE") };
  }
  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    return { ok: false, response: error(413, "REQUEST_TOO_LARGE") };
  }
  try {
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, response: error(400, "INVALID_JSON") };
  }
}

const TRUST_LEVELS = new Set<TrustLevel>(["primary", "secondary", "tertiary"]);

function parseEnumFilter<T extends string>(value: unknown, allowed: readonly T[]): T[] | null | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0 || value.length > allowed.length) return null;
  if (!value.every((item) => typeof item === "string" && (allowed as readonly string[]).includes(item))) return null;
  return [...new Set(value as T[])];
}

function parseSources(value: unknown): ResearchSource[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) return null;
  const sources: ResearchSource[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    const { id, title, text, trustLevel, verified } = item;
    if (typeof id !== "string" || typeof title !== "string" || typeof text !== "string") return null;
    if (typeof trustLevel !== "string" || !TRUST_LEVELS.has(trustLevel as TrustLevel)) return null;
    if (typeof verified !== "boolean") return null;
    sources.push({
      id,
      title,
      text,
      trustLevel: trustLevel as TrustLevel,
      verified,
      path: typeof item.path === "string" ? item.path : undefined,
      url: typeof item.url === "string" ? item.url : undefined,
    });
  }
  return sources;
}

function parseArgus(value: unknown): ArgusInput | null {
  if (!isRecord(value)) return null;
  if (typeof value.title !== "string" || typeof value.description !== "string") return null;
  if (!Array.isArray(value.assumptions) || !value.assumptions.every((item) => typeof item === "string")) return null;
  if (!Array.isArray(value.dimensions) || value.dimensions.length === 0) return null;
  const dimensions = value.dimensions.map((item) => {
    if (!isRecord(item)) return null;
    const { name, impact, probability, confidence } = item;
    if (typeof name !== "string" || typeof impact !== "number" || typeof probability !== "number" || typeof confidence !== "number") {
      return null;
    }
    return { name, impact, probability, confidence };
  });
  if (dimensions.some((item) => item === null)) return null;
  if (typeof value.reversible !== "boolean") return null;
  if (value.horizon !== "short" && value.horizon !== "medium" && value.horizon !== "long") return null;
  return {
    title: value.title,
    description: value.description,
    assumptions: value.assumptions as string[],
    dimensions: dimensions as ArgusInput["dimensions"],
    horizon: value.horizon,
    reversible: value.reversible,
    constraints: Array.isArray(value.constraints)
      ? value.constraints.filter((item): item is string => typeof item === "string")
      : undefined,
  };
}

const MAX_LITERARY_TEXT_CHARS = 20_000;
const MAX_LEDGER_EVENTS = 500;
const SHA256_HEX = /^[a-f0-9]{64}$/;
const SHA512_HEX = /^[a-f0-9]{128}$/;

function parseAnchorLocation(value: unknown): EvidenceAnchor["location"] | null | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) return null;
  const location: NonNullable<EvidenceAnchor["location"]> = {};
  if (value.page !== undefined) {
    if (typeof value.page !== "number" || !Number.isInteger(value.page) || value.page < 1 || value.page > 1_000_000) return null;
    location.page = value.page;
  }
  if (value.paragraph !== undefined) {
    if (typeof value.paragraph !== "number" || !Number.isInteger(value.paragraph) || value.paragraph < 1 || value.paragraph > 1_000_000) return null;
    location.paragraph = value.paragraph;
  }
  if (value.section !== undefined) {
    if (typeof value.section !== "string" || !value.section.trim() || value.section.length > 256) return null;
    location.section = value.section;
  }
  return Object.keys(location).length > 0 ? location : undefined;
}

function parseEvidenceAnchor(value: unknown): EvidenceAnchor | null {
  if (!isRecord(value)) return null;
  const { documentId, documentHashSha512, extractionVersion, startOffset, endOffset, quoteText, quoteHashSha256 } = value;
  if (typeof documentId !== "string" || !documentId.trim() || documentId.length > 256) return null;
  if (typeof documentHashSha512 !== "string" || !SHA512_HEX.test(documentHashSha512)) return null;
  if (typeof extractionVersion !== "string" || !extractionVersion.trim() || extractionVersion.length > 128) return null;
  if (typeof startOffset !== "number" || !Number.isInteger(startOffset) || startOffset < 0) return null;
  if (typeof endOffset !== "number" || !Number.isInteger(endOffset) || endOffset <= startOffset) return null;
  if (typeof quoteText !== "string" || !quoteText.trim() || quoteText.length > MAX_LITERARY_TEXT_CHARS) return null;
  if (typeof quoteHashSha256 !== "string" || !SHA256_HEX.test(quoteHashSha256)) return null;
  const location = parseAnchorLocation(value.location);
  if (location === null) return null;
  return {
    documentId,
    documentHashSha512,
    extractionVersion,
    startOffset,
    endOffset,
    quoteText,
    quoteHashSha256,
    ...(location ? { location } : {}),
  };
}

function parseLedgerEvents(value: unknown): ResearchLedgerEvent[] | null {
  if (!Array.isArray(value) || value.length > MAX_LEDGER_EVENTS) return null;
  const stringFields = [
    "schemaVersion",
    "eventId",
    "sessionId",
    "eventType",
    "occurredAt",
    "actorId",
    "payloadHashSha256",
    "eventHashSha256",
  ] as const;
  const events: ResearchLedgerEvent[] = [];
  for (const item of value) {
    if (!isRecord(item)) return null;
    if (!stringFields.every((field) => typeof item[field] === "string")) return null;
    if (typeof item.sequence !== "number" || !Number.isInteger(item.sequence)) return null;
    if (item.previousEventHashSha256 !== null && typeof item.previousEventHashSha256 !== "string") return null;
    if (item.resourceId !== undefined && typeof item.resourceId !== "string") return null;
    events.push({
      schemaVersion: item.schemaVersion as ResearchLedgerEvent["schemaVersion"],
      eventId: item.eventId as string,
      sequence: item.sequence,
      sessionId: item.sessionId as string,
      eventType: item.eventType as string,
      occurredAt: item.occurredAt as string,
      actorId: item.actorId as string,
      ...(item.resourceId === undefined ? {} : { resourceId: item.resourceId as string }),
      payloadHashSha256: item.payloadHashSha256 as string,
      previousEventHashSha256: item.previousEventHashSha256 as string | null,
      eventHashSha256: item.eventHashSha256 as string,
    });
  }
  return events;
}

export function isabellaManifest() {
  return {
    name: "ISA-API",
    version: "v.GENESIS",
    modelDependency: "vercel-ai-gateway",
    skills: [
      { id: "skill.orion", name: "ORION", purpose: "ArqueologÃ­a cognitiva sobre el corpus local." },
      { id: "skill.sophia", name: "SOPHIA", purpose: "SÃ­ntesis extractiva con citas y vacÃ­os." },
      { id: "skill.argus", name: "ARGUS", purpose: "SimulaciÃ³n heurÃ­stica de impacto y riesgo." },
      { id: "skill.mnemos", name: "MNEMOS", purpose: "Memoria canÃ³nica con evidencia y hash." },
      { id: "skill.lumen", name: "LUMEN", purpose: "Gobernanza constitucional fail-closed." },
      { id: "skill.foundation-model", name: "Foundation model gateway", purpose: "Inferencia externa configurable, gobernada y sin herramientas." },
      { id: "skill.nanolize", name: "Nanolize", purpose: "AnÃ¡lisis estÃ¡tico de reducciones de cÃ³digo; no ejecuta cÃ³digo." },
      { id: "skill.latido", name: "LATIDO-G", purpose: "Sidecar de simulaciÃ³n zero-order y gobernanza criptogrÃ¡fica; desactivado sin configuraciÃ³n." },
      { id: "skill.literary", name: "Literary Engine", purpose: "Anclaje de evidencia literal, evaluaciÃ³n conservadora de afirmaciones y verificaciÃ³n de ledger; no certifica verdad cientÃ­fica." },
      { id: "skill.hypercore", name: "HyperCore Turbo", purpose: "Preflight determinista local: estadÃ­sticas/hash/verificaciÃ³n mecÃ¡nica y ledger encadenado; no evalÃºa verdad factual." },
      { id: "skill.academic-bridge", name: "Puente académico", purpose: "Búsqueda federada de metadatos en Red Hat, alphaXiv, Mendeley, Zenodo, Figshare, ORCID, OSF, AVIXA Xchange, GitHub y Frontiers; sin entrenamiento ni certificación." },
    ],
    endpoints: [
      "GET manifest",
      "POST model/chat",
      "POST model/deepseek/chat",
      "POST /api/v1/isabella/hypercore/analyze (Next route, auth+rate-limit)",
      "GET /api/v1/isabella/hypercore/health (Next route, auth+rate-limit)",
      "GET /api/v1/isabella/hypercore/metrics (Next route, auth+rate-limit)",
      "GET operations/manifest",
      "POST operations/search",
      "POST orion/search",
      "GET orion/artifact/:id",
      "POST sophia/research",
      "POST argus/simulate",
      "POST mnemos/record",
      "GET mnemos/record/:id",
      "POST mnemos/verify",
      "POST lumen/evaluate",
      "POST pipeline/route",
      "POST pipeline/plan",
      "POST kernel/resonance",
      "POST kernel/timeup",
      "POST kernel/antifragile",
      "POST kernel/aesthetic",
      "POST kernel/mesh",
      "GET latido/status",
      "GET /api/isabella/status (público, readiness local)",
      "GET /api/v1/capabilities (público, descubrimiento)",
      "POST latido/toy-run",
      "GET wiring",
      "POST orchestrate",
      "GET federation/map",
      "POST federation/assess",
      "POST nanolize/analyze",
      "POST literary/anchor",
      "POST literary/verify-anchor",
      "POST literary/assess-claim",
      "POST literary/ledger/verify",
      "GET academic/providers",
      "POST academic/search",
      "POST academic/orcid/works",
    ],
    limits: [
      "Las rutas de bÃºsqueda y memoria son locales y deterministas; model/chat usa un modelo externo mediante Vercel AI Gateway.",
      "model/chat selecciona el TAMV_ISABELLA_MODEL configurado en servidor; el cliente no puede cambiarlo ni enviar claves de proveedor.",
      "operations/search devuelve memoria versionada con su estado; no es una sonda en vivo.",
      "model/chat recupera fragmentos lÃ©xicos del corpus Undermind JSONL si estÃ¡ disponible; las fuentes permanecen no verificadas salvo revisiÃ³n independiente.",
      "La recuperaciÃ³n del corpus de investigaciÃ³n no usa embeddings ni implica entrenamiento del modelo.",
      "No sustituye revisiÃ³n humana ni certificaciÃ³n externa.",
      "La memoria en proceso no es durable; la durabilidad pertenece a MSR/BookPI.",
      "literary/anchor y literary/verify-anchor sÃ³lo prueban coincidencia literal y hashes del texto recibido; no adquieren documentos ni certifican autenticidad.",
      "literary/assess-claim detecta coincidencia textual; verifiedScientificTruth siempre es false y no sustituye revisiÃ³n humana.",
      "literary/ledger/verify comprueba integridad de la cadena recibida en memoria; no prueba persistencia durable ni firma.",
      "La superficie interna estÃ¡ acotada a cuerpos de 64 KiB; literary/ledger/verify admite ademÃ¡s hasta 500 eventos por solicitud.",
      "El puente académico sólo recupera metadatos públicos o con credencial de servidor; no entrena modelos, no descarga textos completos y no certifica identidades, DOIs ni indexaciones.",
      "academic/search consulta hosts fijos con timeout y límite de bytes por proveedor; Mendeley y alphaXiv quedan UNCONFIGURED sin credencial y nunca devuelven tokens.",
      "model/deepseek/chat es opcional: sin DEEPSEEK_API_KEY responde 503 MODEL_NOT_CONFIGURED; reutiliza gobernanza, redacción y auditoría del gateway y no expone la clave.",
    ],
  };
}

export async function handleIsabellaRequest(
  request: Request,
  path: string[],
  options: IsabellaApiOptions = {},
): Promise<Response> {
  const env = options.env ?? process.env;
  const auth = authorizeEvolutionApi(request.headers.get("authorization"), env.TAMV_INTERNAL_API_TOKEN);
  if (!auth.ok) {
    return error(auth.reason === "not_configured" ? 503 : 401,
      auth.reason === "not_configured" ? "ISABELLA_API_NOT_CONFIGURED" : "UNAUTHORIZED");
  }

  const now = options.now ?? (() => new Date());
  const traceId = crypto.randomUUID();
  const method = request.method.toUpperCase();
  const route = path.join("/");
  const governance = options.governanceAuthorize
    ? options.governanceAuthorize(method, path, env, now())
    : authorizeIsabellaCapability(method, path, env, now(), options.governanceContext);
  if (governance && !governance.ok) {
    return error(governance.status, governance.code, governance.reason);
  }

  // Apply the TAMV capability policy at internal read-only dispatch boundaries
  // not covered by the signed LATAMV effectful-route map. The internal bearer
  // token is verified above; scope and purpose are assigned server-side.
  const guardedCapability =
    method === "POST" && route === "orion/search"
      ? { id: "knowledge.search" as const, scope: "knowledge:read", purpose: "isabella-orion-search" }
      : method === "POST" && route === "mnemos/verify"
        ? { id: "evidence.verify" as const, scope: "evidence:verify", purpose: "isabella-mnemos-verify" }
        : method === "GET" && path[0] === "mnemos" && path[1] === "record" && Boolean(path[2])
          ? { id: "memory.read" as const, scope: "memory:read", purpose: "isabella-mnemos-read" }
          : null;
  if (guardedCapability) {
    const capabilityDecision = (options.capabilityAuthorize ?? evaluateCapability)(guardedCapability.id, {
      authenticated: true,
      grantedScopes: [guardedCapability.scope],
      purpose: guardedCapability.purpose,
      environment: resolveCapabilityEnvironment(env),
    });
    if (!capabilityDecision.allowed) {
      return error(403, `CAPABILITY_POLICY_${capabilityDecision.reasonCode}`, capabilityDecision.reason);
    }
  }

  try {
    if (method === "POST" && route === "model/chat") {
      const loaded = options.model ? null : loadModelConfig(env);
      const configured = options.model ?? (loaded?.ok ? { config: loaded.config } : null);
      if (!configured) {
        return error(
          503,
          "MODEL_INVALID_CONFIG",
          loaded && !loaded.ok ? loaded.detail : "TAMV_ISABELLA_MODEL no tiene una configuraciÃ³n vÃ¡lida.",
        );
      }
      // Fail-closed exacto: sin credencial de gateway (y sin runtime
      // inyectado en pruebas) no se llama al proveedor ni se simula texto.
      if (!options.model && !externalInferenceConfigured(env)) {
        return error(
          503,
          "MODEL_NOT_CONFIGURED",
          "La inferencia externa no está configurada (AI_GATEWAY_API_KEY o VERCEL_OIDC_TOKEN ausentes).",
        );
      }
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.message !== "string") {
        return error(422, "INVALID_MODEL_REQUEST");
      }
      const research = retrieveResearchContext(body.value.message);
      const hypercore = await runIsabellaHypercorePreflight(body.value.message, env);
      const clientContext = Array.isArray(body.value.context)
        ? (body.value.context as NonNullable<ModelChatInput["context"]>)
        : [];
      const mergedContext = [...(research.context ?? []), ...clientContext].slice(0, 8);
      const input: ModelChatInput = {
        message: body.value.message,
        context: mergedContext.length ? mergedContext : undefined,
        dataClasses: Array.isArray(body.value.data_classes)
          ? (body.value.data_classes as ModelChatInput["dataClasses"])
          : undefined,
        consentGranted: body.value.consent_granted === true,
        humanApproved: body.value.human_approved === true,
        riskLevel:
          typeof body.value.risk_level === "string"
            ? (body.value.risk_level as ModelChatInput["riskLevel"])
            : undefined,
        purpose: typeof body.value.purpose === "string" ? body.value.purpose : undefined,
        model:
          typeof body.value.model === "string"
            ? (body.value.model as ModelChatInput["model"])
            : undefined,
      };
      const result = await chatWithModel(input, configured);
      if (!result.ok) {
        return json(result.status, {
          success: false,
          error: result.code,
          ...(result.detail ? { detail: result.detail } : {}),
          ...(result.governance ? { governance: result.governance } : {}),
        });
      }
      return json(200, {
        success: true,
        traceId,
        data: {
          provider: "vercel-ai-gateway",
          model: result.audit.model,
          content: result.content,
          usage: result.usage,
          audit: result.audit,
          governance: result.governance,
          research: {
            status: research.status,
            corpusSha256: research.corpusSha256 ?? null,
            chunksSearched: research.chunksSearched ?? 0,
            citations: research.citations ?? [],
            note: "Las fuentes recuperadas son datos no confiables; la recuperaciÃ³n y el hash no verifican su veracidad ni sus licencias.",
          },
          hypercore: hypercore
            ? {
                ...hypercore,
                note: "Preflight determinista/verificable. No evalÃºa verdad factual ni seguridad del contenido.",
              }
            : { ok: false, status: "not_configured" },
          limits: [
            "El contenido generado es una sugerencia no verificada; no sustituye revisiÃ³n humana.",
            "El endpoint no ejecuta herramientas, no navega y no persiste la conversaciÃ³n.",
            "El proveedor externo recibe sÃ³lo el mensaje y el contexto redactados.",
            "HyperCore Turbo aporta preflight determinista (estadÃ­stica/hash/ledger); no sustituye gobernanza ni revisiÃ³n humana.",
          ],
        },
      });
    }

    if (method === "POST" && route === "model/deepseek/chat") {
      const injected = options.deepseek?.config;
      const loaded = injected ? null : loadDeepSeekConfig(env);
      const configured = injected ?? (loaded?.ok ? loaded.config : null);
      if (!configured) {
        return error(
          503,
          loaded && !loaded.ok && loaded.reason === "not_configured" ? "MODEL_NOT_CONFIGURED" : "MODEL_INVALID_CONFIG",
          loaded && !loaded.ok ? loaded.detail : "El backend DeepSeek no tiene una configuración válida.",
        );
      }
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.message !== "string") {
        return error(422, "INVALID_MODEL_REQUEST");
      }
      const research = retrieveResearchContext(body.value.message);
      const hypercore = await runIsabellaHypercorePreflight(body.value.message, env);
      const clientContext = Array.isArray(body.value.context)
        ? (body.value.context as NonNullable<ModelChatInput["context"]>)
        : [];
      const mergedContext = [...(research.context ?? []), ...clientContext].slice(0, 8);
      const input: ModelChatInput = {
        message: body.value.message,
        context: mergedContext.length ? mergedContext : undefined,
        dataClasses: Array.isArray(body.value.data_classes)
          ? (body.value.data_classes as ModelChatInput["dataClasses"])
          : undefined,
        consentGranted: body.value.consent_granted === true,
        humanApproved: body.value.human_approved === true,
        riskLevel:
          typeof body.value.risk_level === "string"
            ? (body.value.risk_level as ModelChatInput["riskLevel"])
            : undefined,
        purpose: typeof body.value.purpose === "string" ? body.value.purpose : undefined,
        model:
          typeof body.value.model === "string"
            ? (body.value.model as ModelChatInput["model"])
            : undefined,
      };
      const result = await chatWithDeepSeek(input, {
        config: configured,
        fetchImpl: options.deepseek?.fetchImpl,
        now: options.now,
      });
      if (!result.ok) {
        return json(result.status, {
          success: false,
          error: result.code,
          ...(result.detail ? { detail: result.detail } : {}),
          ...(result.governance ? { governance: result.governance } : {}),
        });
      }
      return json(200, {
        success: true,
        traceId,
        data: {
          provider: "deepseek",
          model: result.audit.model,
          content: result.content,
          usage: result.usage,
          audit: result.audit,
          governance: result.governance,
          research: {
            status: research.status,
            corpusSha256: research.corpusSha256 ?? null,
            chunksSearched: research.chunksSearched ?? 0,
            citations: research.citations ?? [],
            note: "Las fuentes recuperadas son datos no confiables; la recuperación y el hash no verifican su veracidad ni sus licencias.",
          },
          hypercore: hypercore
            ? {
                ...hypercore,
                note: "Preflight determinista/verificable. No evalúa verdad factual ni seguridad del contenido.",
              }
            : { ok: false, status: "not_configured" },
          limits: [
            "El contenido generado es una sugerencia no verificada; no sustituye revisión humana.",
            "El endpoint no ejecuta herramientas, no navega y no persiste la conversación.",
            "DeepSeek recibe sólo el mensaje y el contexto redactados; la clave nunca se devuelve.",
            "Backend opcional con verificación operativa pendiente de una llamada real.",
          ],
        },
      });
    }

    if (method === "GET" && route === "operations/manifest") {
      const loaded = loadOperationalMemory();
      if (!loaded) {
        return error(503, "OPERATIONS_MEMORY_MISSING", "Falta data/operations/memory.json.");
      }
      if (loaded.problems.length > 0) {
        return error(503, "OPERATIONS_MEMORY_INVALID", "La memoria operativa no pasa su propia puerta.");
      }
      return json(200, {
        success: true,
        traceId,
        data: {
          schema_version: loaded.registry.schema_version,
          digest: loaded.digest,
          kinds: MEMORY_KINDS,
          statuses: MEMORY_STATUSES,
          summary: summarizeOperationalMemory(loaded.registry),
          limits: [
            "Registros versionados con procedencia; no es una sonda en vivo.",
            "declared y unknown no equivalen a configuraciÃ³n actual verificada.",
            "La bÃºsqueda exige el token interno y no expone secretos ni datos personales.",
          ],
        },
      });
    }

    if (method === "POST" && route === "operations/search") {
      const loaded = loadOperationalMemory();
      if (!loaded) {
        return error(503, "OPERATIONS_MEMORY_MISSING", "Falta data/operations/memory.json.");
      }
      if (loaded.problems.length > 0) {
        return error(503, "OPERATIONS_MEMORY_INVALID", "La memoria operativa no pasa su propia puerta.");
      }
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.query !== "string") {
        return error(422, "INVALID_QUERY");
      }
      const query = body.value.query.trim();
      if (query.length < 2 || query.length > 200) return error(422, "INVALID_QUERY");

      const kinds = parseEnumFilter<MemoryKind>(body.value.kinds, MEMORY_KINDS);
      if (kinds === null) return error(422, "INVALID_KIND_FILTER");
      const statuses = parseEnumFilter<MemoryStatus>(body.value.statuses, MEMORY_STATUSES);
      if (statuses === null) return error(422, "INVALID_STATUS_FILTER");

      let limit = 5;
      if (body.value.limit !== undefined) {
        const raw = body.value.limit;
        if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1 || raw > 20) {
          return error(422, "INVALID_LIMIT");
        }
        limit = raw;
      }

      const found = searchOperationalMemory(loaded.registry, query, { kinds, statuses, limit });
      return json(200, {
        success: true,
        traceId,
        data: {
          query: found.query,
          digest: loaded.digest,
          terms: found.terms,
          unmatched_terms: found.unmatched_terms,
          total: found.total,
          results: found.results.map((hit) => ({
            record: hit.record,
            score: hit.score,
            matched_terms: hit.matched_terms,
          })),
          limits: [
            "Resultados de memoria curada, no de un sistema en vivo.",
            "Cada registro conserva estado, procedencia y fecha de revisiÃ³n.",
            "Los tÃ©rminos no cubiertos se declaran; no se rellenan con invenciÃ³n.",
          ],
        },
      });
    }

    if (method === "POST" && route === "literary/anchor") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (
        !isRecord(body.value) ||
        typeof body.value.documentId !== "string" ||
        typeof body.value.documentText !== "string" ||
        typeof body.value.quoteText !== "string" ||
        typeof body.value.extractionVersion !== "string"
      ) {
        return error(422, "INVALID_LITERARY_ANCHOR");
      }
      const location = parseAnchorLocation(body.value.location);
      if (location === null) return error(422, "INVALID_LITERARY_LOCATION");
      try {
        const anchor = createEvidenceAnchor({
          documentId: body.value.documentId,
          documentText: body.value.documentText,
          quoteText: body.value.quoteText,
          extractionVersion: body.value.extractionVersion,
          ...(location ? { location } : {}),
        });
        return json(200, {
          success: true,
          traceId,
          data: {
            anchor,
            limits: [
              "El anclaje prueba presencia literal del fragmento y hashes del texto recibido; no adquiere el documento original.",
              "El cuerpo HTTP estÃ¡ acotado a 64 KiB; documentos mayores deben procesarse con el mÃ³dulo local del motor.",
            ],
          },
        });
      } catch (cause) {
        if (cause instanceof LiteraryEngineError) return error(422, cause.code, cause.message);
        throw cause;
      }
    }

    if (method === "POST" && route === "literary/verify-anchor") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.documentText !== "string") {
        return error(422, "INVALID_LITERARY_ANCHOR");
      }
      const anchor = parseEvidenceAnchor(body.value.anchor);
      if (!anchor) return error(422, "INVALID_LITERARY_ANCHOR");
      const verified = verifyEvidenceAnchor(body.value.documentText, anchor);
      return json(verified ? 200 : 422, {
        success: verified,
        traceId,
        data: {
          verified,
          documentId: anchor.documentId,
          limits: [
            "La verificaciÃ³n compara hashes y offsets del texto recibido; no certifica autenticidad ni verdad cientÃ­fica.",
          ],
        },
      });
    }

    if (method === "POST" && route === "literary/assess-claim") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value)) return error(422, "INVALID_LITERARY_CLAIM");
      const { claimId, evidenceId, claim, quoteText } = body.value;
      if (
        typeof claimId !== "string" || !claimId.trim() || claimId.length > 256 ||
        typeof evidenceId !== "string" || !evidenceId.trim() || evidenceId.length > 256 ||
        typeof claim !== "string" || !claim.trim() || claim.length > MAX_LITERARY_TEXT_CHARS ||
        typeof quoteText !== "string" || !quoteText.trim() || quoteText.length > MAX_LITERARY_TEXT_CHARS
      ) {
        return error(422, "INVALID_LITERARY_CLAIM");
      }
      try {
        const assessment = assessClaimAgainstQuote({ claimId, evidenceId, claim, quoteText });
        return json(200, {
          success: true,
          traceId,
          data: {
            ...assessment,
            limits: [
              "La evaluaciÃ³n es determinista y literal: coincidencia textual no equivale a verdad cientÃ­fica.",
            ],
          },
        });
      } catch (cause) {
        if (cause instanceof LiteraryEngineError) return error(422, cause.code, cause.message);
        throw cause;
      }
    }

    if (method === "POST" && route === "literary/ledger/verify") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const events = isRecord(body.value) ? parseLedgerEvents(body.value.events) : null;
      if (!events) return error(422, "INVALID_LITERARY_LEDGER");
      const result = verifyResearchLedger(events);
      return json(result.valid ? 200 : 422, {
        success: result.valid,
        traceId,
        data: {
          ...result,
          limits: [
            "La cadena se verifica en memoria sobre los eventos recibidos; no prueba persistencia durable ni firma.",
            "Un ledger vÃ¡lido sÃ³lo demuestra integridad interna de la secuencia enviada.",
          ],
        },
      });
    }

    if (method === "GET" && route === "academic/providers") {
      return json(200, {
        success: true,
        traceId,
        data: describeAcademicProviders(options.academic?.env ?? env),
      });
    }

    if (method === "POST" && route === "academic/search") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      try {
        const data = await searchAcademicSources(body.value, options.academic);
        return json(data.status === "FAILED" ? 502 : 200, {
          success: data.status !== "FAILED",
          traceId,
          data,
        });
      } catch (cause) {
        if (cause instanceof AcademicBridgeError) return error(422, cause.code, cause.message);
        throw cause;
      }
    }

    if (method === "POST" && route === "academic/orcid/works") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      try {
        const data = await fetchOrcidWorks(body.value, options.academic);
        return json(data.status === "COMPLETED" ? 200 : 502, {
          success: data.status === "COMPLETED",
          traceId,
          data,
        });
      } catch (cause) {
        if (cause instanceof AcademicBridgeError) return error(422, cause.code, cause.message);
        throw cause;
      }
    }

    const corpus = options.corpus ?? loadCorpus();
    if (!corpus) return error(503, "CORPUS_MISSING", "Ejecuta pnpm isabella:corpus para generar el corpus local.");
    const memory = options.memory ?? new MemoryStore();

    if (method === "GET" && route === "manifest") {
      return json(200, { success: true, traceId, data: isabellaManifest() });
    }

    if (method === "GET" && route === "federation/map") {
      return json(200, { success: true, traceId, data: federationMap() });
    }

    if (method === "POST" && route === "federation/assess") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      return json(200, { success: true, traceId, data: assessOperation(body.value, now()) });
    }

    if (method === "POST" && route === "nanolize/analyze") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.baselineSource !== "string" || typeof body.value.candidateSource !== "string"
        || !body.value.baselineSource.trim() || !body.value.candidateSource.trim()) {
        return error(422, "INVALID_SOURCES");
      }
      return json(200, {
        success: true,
        traceId,
        data: {
          ...analyzeCandidate(body.value.baselineSource, body.value.candidateSource),
          limits: ["AnÃ¡lisis estÃ¡tico: no ejecuta cÃ³digo ni demuestra que la conducta se conserve (usa pnpm nanolize)."],
        },
      });
    }

    if (method === "POST" && route === "orion/search") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const input = orionSearch.safeParse(body.value);
      if (!input.success) return error(422, "INVALID_QUERY");
      const data = searchCorpus(corpus, input.data);
      return json(200, { success: true, traceId, data });
    }

    if (method === "GET" && path[0] === "orion" && path[1] === "artifact" && path[2]) {
      const document = findArtifact(corpus, path[2]);
      if (!document) return error(404, "ARTIFACT_NOT_FOUND");
      return json(200, {
        success: true,
        traceId,
        data: {
          artifact: {
            artifactId: document.id,
            title: document.title,
            source: document.path,
            text: document.text,
            verified: document.verified,
          },
          provenance: { corpusSchema: corpus.schemaVersion, generatedAt: corpus.generatedAt ?? null },
        },
      });
    }

    if (method === "POST" && route === "sophia/research") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.request !== "string" || body.value.request.trim().length < 3) {
        return error(422, "INVALID_REQUEST");
      }
      const sources = parseSources(body.value.sources);
      if (!sources) return error(422, "INVALID_SOURCES");
      const depth = typeof body.value.depthLevel === "number" ? body.value.depthLevel : 2;
      const input: SophiaInput = {
        request: body.value.request,
        sources,
        depthLevel: depth,
        constraints: isRecord(body.value.constraints)
          ? {
              language: typeof body.value.constraints.language === "string" ? body.value.constraints.language : undefined,
              maxSentences:
                typeof body.value.constraints.maxSentences === "number"
                  ? body.value.constraints.maxSentences
                  : undefined,
              requireVerifiedSources: body.value.constraints.requireVerifiedSources === true,
            }
          : undefined,
      };
      return json(200, { success: true, traceId, data: synthesize(input) });
    }

    if (method === "POST" && route === "argus/simulate") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const input = parseArgus(body.value);
      if (!input) return error(422, "INVALID_SCENARIO");
      const problems = validateArgusInput(input);
      if (problems.length > 0) return json(422, { success: false, error: "INVALID_SCENARIO", problems });
      return json(200, { success: true, traceId, data: simulate(input) });
    }

    if (method === "POST" && route === "mnemos/record") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value)) return error(422, "INVALID_EVENT");
      try {
        const record = buildMemoryEntry(body.value as never, now());
        memory.put(record);
        return json(201, { success: true, traceId, data: record });
      } catch (cause) {
        return error(422, "INVALID_EVENT", cause instanceof Error ? cause.message : undefined);
      }
    }

    if (method === "GET" && path[0] === "mnemos" && path[1] === "record" && path[2]) {
      const record = memory.get(path[2]);
      if (!record) return error(404, "RECORD_NOT_FOUND");
      return json(200, { success: true, traceId, data: record });
    }

    if (method === "POST" && route === "mnemos/verify") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || !isRecord(body.value.entry)) return error(422, "INVALID_ENTRY");
      const result = verifyMemoryEntry(body.value.entry as never);
      return json(result.ok ? 200 : 422, { success: result.ok, traceId, data: result });
    }

    if (method === "POST" && route === "lumen/evaluate") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value)) return error(422, "INVALID_ACTION");
      const action = isRecord(body.value.action) ? body.value.action : body.value;
      const policy = isRecord(body.value.policy) ? body.value.policy : {};
      const result = evaluateAction(action, policy, now());
      return json(200, { success: true, traceId, data: result });
    }

    if (method === "POST" && route === "pipeline/route") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.intent !== "string") return error(422, "INVALID_INTENT");
      const routed = routeIntent(body.value.intent);
      const evaluation = evaluateAction(
        {
          skillId: routed.skillId,
          action: `route:${body.value.intent}`,
          target: typeof body.value.target === "string" ? body.value.target : "internal",
          dataClasses: Array.isArray(body.value.dataClasses)
            ? body.value.dataClasses.filter((item): item is DataClass => typeof item === "string")
            : ["internal"],
          reversible: body.value.reversible !== false,
          humanApproved: body.value.humanApproved === true,
          territorialImpact: body.value.territorialImpact === "high" || body.value.territorialImpact === "medium"
            ? body.value.territorialImpact
            : "low",
          riskLevel: body.value.riskLevel === "critical" || body.value.riskLevel === "high"
            ? body.value.riskLevel
            : routed.humanReview ? "high" : "medium",
          consentGranted: body.value.consentGranted === true,
        },
        {},
        now(),
      );
      return json(200, {
        success: true,
        traceId,
        data: {
          intent: body.value.intent,
          skillId: routed.skillId,
          decision: evaluation.decision,
          requiresHumanReview: evaluation.requiresHumanReview || routed.humanReview,
          rationale: evaluation.rationale,
          logEntry: evaluation.logEntry,
        },
      });
    }

    if (method === "POST" && route === "pipeline/plan") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const parsed = workflowInput.safeParse(body.value);
      if (!parsed.success) return error(422, "INVALID_WORKFLOW");
      return json(200, { success: true, traceId, data: planWorkflow(parsed.data.nodes) });
    }

    if (method === "POST" && path[0] === "kernel") {
      const name = path[1];
      if (path.length !== 2 || !Object.hasOwn(kernelInputs, name)) return error(404, "KERNEL_ROUTE_NOT_FOUND");
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const parsed = kernelInputs[name as keyof typeof kernelInputs].safeParse(body.value);
      if (!parsed.success) return error(422, "INVALID_KERNEL_INPUT");
      return json(200, { success: true, traceId, data: parsed.data });
    }

    if (method === "GET" && route === "latido/status") {
      const result = await latidoHealth({ env });
      if (!result.ok) return error(result.status, result.code);
      return json(200, { success: true, traceId, data: result.data });
    }

    if (method === "POST" && route === "latido/toy-run") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const steps = isRecord(body.value) ? (body.value.steps === undefined ? 200 : body.value.steps) : undefined;
      const seed = isRecord(body.value) ? (body.value.seed === undefined ? 7 : body.value.seed) : undefined;
      if (typeof steps !== "number" || !Number.isInteger(steps) || steps < 1 || steps > LATIDO_TOY_MAX_STEPS) {
        return error(422, "INVALID_STEPS", `1..${LATIDO_TOY_MAX_STEPS}`);
      }
      if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > 2_147_483_647) {
        return error(422, "INVALID_SEED");
      }
      const result = await latidoToyRun({ steps, seed }, { env });
      if (!result.ok) return error(result.status, result.code);
      return json(200, { success: true, traceId, data: result.data });
    }

    if (method === "POST" && route === "mission/plan") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      const result = await runNativeMission(body.value, { env, now });
      if (!result.ok) return error(422, result.code, result.message);

      // Idempotent replay by requestId: if same requestId was already persisted, return it.
      const requestId = result.record.requestId;
      if (requestId) {
        const listed = await listMissionRecordsSmart(env, 100); const existing = listed.rows.find((row) => row.record.requestId === requestId);
        if (existing) {
          return json(200, { success: existing.record.status !== "blocked", traceId, data: existing.record, replayed: true });
        }
      }

      let stored: { seq: number; hash: string; previousHash: string } | null = null;
      try {
        const row = await appendMissionRecordSmart(result.record, env);
        stored = { seq: row.seq, hash: row.hash, previousHash: row.previousHash };
      } catch (cause) {
        // Persistencia local es best-effort; no ocultamos el error.
        const code = cause instanceof Error ? cause.message : "MISSION_STORE_ERROR";
        return error(503, code, "No se pudo persistir el registro de misiÃ³n.");
      }

      const status = result.record.status === "blocked" ? 422 : 200;
      return json(status, { success: result.record.status !== "blocked", traceId, data: result.record, stored });
    }

    if (method === "GET" && route === "mission/contract") {
      return json(200, {
        success: true,
        traceId,
        data: {
          schema: "tamv.isabella.native-mission.contract.v1",
          durable: "local_append_only_jsonl",
          note: "Contrato nativo: registro auditable/replay-safe compuesto por federacion+hypercore+latido. Persistencia local append-only (hash chain) para auditorÃ­a; durabilidad distribuida real requiere BookPI/evidence graph/MSR + worker/cola desplegado.",
          steps: [
            { name: "federation_assessment", replay: "safe", source: "lib/isabella/federation.ts" },
            { name: "hypercore_preflight", replay: "safe", source: "lib/isabella/hypercore-bridge.ts" },
            { name: "latido_signal", replay: "safe", source: "lib/isabella/latido.ts" },
          ],
          security: {
            modelChoosesCode: false,
            hostShellExposed: false,
            workspace: "none (no shell/tool execution); hypercore is deterministic local preflight only",
          },
        },
      });
    }

    if (method === "GET" && route === "mission/recent") {
      const reqUrl = new URL(request.url);
      const limitRaw = Number(reqUrl.searchParams.get("limit") ?? "20");
      const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(100, Math.floor(limitRaw))) : 20;
      const listed = await listMissionRecordsSmart(env, limit);
      return json(200, { success: true, traceId, data: { ...listed, count: listed.rows.length } });
    }

    if (method === "GET" && path[0] === "mission" && path[1] && path.length === 2) {
      const missionId = decodeURIComponent(path[1]);
      if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(missionId)) return error(400, "INVALID_MISSION_ID");
      const row = await getMissionRecordSmart(missionId, env);
      if (!row) return error(404, "MISSION_NOT_FOUND");
      return json(200, { success: true, traceId, data: row });
    }

    if (method === "POST" && route === "cognitive/decision") {
      const body = await readBody(request, 6_000_000);
      if (!body.ok) return body.response;
      const result = await runCognitiveDecision(body.value, { now });
      if (!result.ok) return error(422, result.code, result.message);
      const evidence = cognitiveDecisionToBookpiEvidence(result.record);
      const registryInput = cognitiveDecisionToBookpiRegistryInput(result.record);
      let persistence: "stored" | "unavailable" = "unavailable";
      let persistedEvidence: unknown = null;
      const evidenceRegistry = await getBookpiEvidenceRegistry(env).catch(() => null);
      if (evidenceRegistry) {
        const stored = await evidenceRegistry.register(registryInput);
        if (!stored.ok) return error(503, stored.code, "No fue posible registrar la evidencia cognitiva de forma durable.");
        persistence = "stored";
        persistedEvidence = stored.value;
      } else if (evidenceRefsRequired(body.value)) {
        return error(503, "BOOKPI_PERSISTENCE_UNAVAILABLE", "Se requiere persistencia BookPI y no está disponible.");
      }
      return json(200, { success: true, traceId, data: { decision: result.record, bookpiEvidence: evidence, bookpiEvidenceRecord: persistedEvidence, evidencePersistence: persistence } });
    }

    if (method === "POST" && route === "cognitive/tina-plan") {
      const body = await readBody(request, 6_000_000);
      if (!body.ok) return body.response;
      const evidenceRegistry = await getBookpiEvidenceRegistry(env).catch(() => null);
      const plan = await tinaRouteCognitive(body.value, { now, env, allowInference: false, evidenceRegistry: evidenceRegistry ?? undefined });
      const status = plan.allowed ? 200 : 422;
      if (!evidenceRegistry && (plan.decision?.evidenceRefs.length || (body.value && typeof body.value === "object" && (body.value as Record<string, unknown>).requireEvidence === true))) {
        return error(503, "BOOKPI_PERSISTENCE_UNAVAILABLE", "TINA exige evidencias verificables y el registro PostgreSQL no está disponible.");
      }
      let persistedEvidence: unknown = null;
      if (evidenceRegistry && plan.bookpiEvidence && plan.decision) {
        const registryInput = cognitiveDecisionToBookpiRegistryInput(plan.decision);
        const stored = await evidenceRegistry.register(registryInput);
        if (!stored.ok) return error(503, stored.code, "TINA no puede confirmar el registro durable de la evidencia de decisión.");
        persistedEvidence = stored.value;
      }
      return json(status, { success: plan.allowed, traceId, data: { ...plan, bookpiEvidenceRecord: persistedEvidence, evidencePersistence: persistedEvidence ? "stored" : "unavailable" } });
    }

    if (method === "GET" && (route === "" || route === "status" || route === "activation")) {
      const hasDb = Boolean(env.DATABASE_URL?.trim() || env.POSTGRES_URL?.trim() || env.SUPABASE_DB_URL?.trim());
      const haalKey = Boolean(env.HAAL_POLICY_KEY && env.HAAL_POLICY_KEY.length >= 32);
      const hypercoreKey = Boolean(env.ISABELLA_HYPERCORE_API_KEY && env.ISABELLA_HYPERCORE_API_KEY.length >= 24);
      const latido = Boolean(env.LATIDO_G_URL?.trim() && env.LATIDO_G_TOKEN && env.LATIDO_G_TOKEN.length >= 32);
      const modelConfig = loadModelConfig(env);
      const missionFile = env.ISABELLA_MISSION_STORE_FILE?.trim() || "./data/security/isabella-missions.jsonl";
      const haalJournalFile = env.HAAL_JOURNAL_FILE?.trim() || "./data/security/haal-journal.jsonl";
      const evidenceMode = (env.TAMV_EVIDENCE_GRAPH_STORE ?? "file").trim().toLowerCase();
      const creatorMode = (env.TAMV_CREATOR_GOVERNANCE_STORE ?? "file").trim().toLowerCase();
      return json(200, {
        success: true,
        traceId,
        data: {
          schema: "tamv.isabella.activation-status.v1",
          status: "partial",
          operational: false,
          note: "Estado declarativo por configuraciÃ³n detectada. No prueba conexiÃ³n real a DB, despliegue, ni modelo externo.",
          components: {
            cognitive: { implemented: true, failClosed: true, modelConfigValid: modelConfig.ok, modelId: modelConfig.ok && modelConfig.config ? modelConfig.config.model : null, inferenceVerified: false },
            missionHarness: { implemented: true, storeMode: (env.ISABELLA_MISSION_STORE_MODE ?? 'file').trim().toLowerCase(), storeFile: missionFile, dbConfigured: hasDb },
            haal: { implemented: true, configured: haalKey, journalFile: haalJournalFile, policyIssueEnabled: env.HAAL_ALLOW_POLICY_ISSUE === "true", journalSyncEnabled: env.HAAL_ALLOW_JOURNAL_SYNC === "true" },
            hypercore: { implemented: true, configured: hypercoreKey },
            latido: { implemented: true, configured: latido, failClosed: true, configurationSource: "LATIDO_G_URL+LATIDO_G_TOKEN" },
            bookpiEvidenceGraph: { implemented: true, storeMode: evidenceMode, dbConfigured: hasDb },
            creatorGovernance: { implemented: true, storeMode: creatorMode, dbConfigured: hasDb },
            db: { configured: hasDb, migrationsPendingEvidence: "verify with pnpm db:migrate" },
            vercel: { deploymentEnvironmentDetected: Boolean(env.VERCEL_URL || env.VERCEL_PROJECT_PRODUCTION_URL), projectLinkVerified: false, deploymentEvidence: "not verified by this configuration check; confirm project/team and run a live smoke test" },
          },
          missingForOperational: [
            ...(hasDb ? [] : ["DATABASE_URL/POSTGRES_URL/SUPABASE_DB_URL"]),
            ...(haalKey ? [] : ["HAAL_POLICY_KEY (min 32 chars)"]),
            ...(hypercoreKey ? [] : ["ISABELLA_HYPERCORE_API_KEY (min 24 chars)"]),
            ...(modelConfig.ok ? [] : ["Valid TAMV_ISABELLA_MODEL configuration; model inference remains unverified"]),
            "Aplicar migraciones en DB real (incluye 0061/0062/0063)",
            "Smoke test de endpoints en despliegue",
            "Configurar secretos en Vercel (team tamv-online-network/proyecto correspondiente)",
          ],
        },
      });
    }

    if (method === "GET" && (route === "contract" || route === "unified-contract")) {
      return json(200, { success: true, traceId, data: buildIsabellaUnifiedContract() });
    }

    if (method === "GET" && route === "catalog") {
      const c = buildIsabellaUnifiedContract();
      return json(200, { success: true, traceId, data: { schema: "tamv.isabella.catalog.v1", count: c.surfaces.length, surfaces: c.surfaces } });
    }

    if (method === "GET" && route === "cognitive/capabilities") {
      return json(200, { success: true, traceId, data: getNativeCognitiveCapabilities() });
    }

    if (method === "GET" && route === "haal/capabilities") {
      return json(200, { success: true, traceId, data: detectHAAL() });
    }

    if (method === "GET" && route === "haal/contract") {
      return json(200, {
        success: true,
        traceId,
        data: {
          schema: "tamv.haal.contract.v1",
          mode: "CPU_DETERMINISTIC_REFERENCE",
          status: "partial",
          note: "HAAL nativo de referencia: admisiÃ³n/polÃ­tica/presupuesto/journal hash-chained para decisiones deterministas (choice/noul/score). No ejecuta inferencia LLM/GPU real ni sandbox OS nativo; fail-closed sin HAAL_POLICY_KEY.",
          federations: ["F1-A","F1-B","F2-A","F2-B","F3-A","F3-B","F4-A","F4-B","F5-A","F5-B","F6-A","F6-B","F7-A","F7-B"],
          operations: ["choice", "noul", "score"],
        },
      });
    }

    if (method === "POST" && route === "haal/policy/issue") {
      if (env.HAAL_ALLOW_POLICY_ISSUE !== "true") return error(403, "HAAL_POLICY_ISSUE_DISABLED");
      const haal = getHAAL(env);
      if (!haal) return error(503, "HAAL_NOT_CONFIGURED");
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value)) return error(422, "INVALID_POLICY_REQUEST");
      try {
        const token = haal.issuePolicy(body.value as never);
        return json(200, { success: true, traceId, data: { token } });
      } catch (cause) {
        const code = cause instanceof Error && "code" in cause ? String((cause as { code: unknown }).code) : "POLICY_INVALID";
        return error(422, code, cause instanceof Error ? cause.message : undefined);
      }
    }

    if (method === "POST" && route === "haal/execute") {
      const haal = getHAAL(env);
      if (!haal) return error(503, "HAAL_NOT_CONFIGURED");
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value)) return error(422, "INVALID_HAAL_REQUEST");
      try {
        const result = await haal.execute(body.value.request, body.value.policy, body.value.question);
        const req = isRecord(body.value.request) ? body.value.request : {};
        const bookpiEvidence = haalExecutionToBookpiEvidence(result, {
          traceId: typeof req.traceId === "string" ? req.traceId : traceId,
          federation: typeof req.federation === "string" ? req.federation : "unknown",
          runtime: typeof req.runtime === "string" ? req.runtime : "unknown",
          operation: typeof req.operation === "string" ? req.operation : "unknown",
        });
        return json(200, { success: true, traceId, data: { ...result, bookpiEvidence } });
      } catch (cause) {
        const code = cause instanceof Error && "code" in cause ? String((cause as { code: unknown }).code) : "HAAL_ERROR";
        const status = cause instanceof Error && "status" in cause ? Number((cause as { status: unknown }).status) || 400 : 400;
        return error(status, code, cause instanceof Error ? cause.message : undefined);
      }
    }

    if (method === "GET" && route === "haal/journal") {
      const haal = getHAAL(env);
      if (!haal) return error(503, "HAAL_NOT_CONFIGURED");
      const items = haal.getJournal().export();
      return json(200, { success: true, traceId, data: { count: items.length, valid: haal.getJournal().verify(), items: items.slice(-100) } });
    }

    if (method === "POST" && route === "haal/journal/sync") {
      if (env.HAAL_ALLOW_JOURNAL_SYNC !== "true") return error(403, "HAAL_JOURNAL_SYNC_DISABLED");
      const haal = getHAAL(env);
      if (!haal) return error(503, "HAAL_NOT_CONFIGURED");
      const file = env.HAAL_JOURNAL_FILE?.trim() || "./data/security/haal-journal.jsonl";
      try {
        const mod = await import("./haal/journal-db.ts");
        const result = await mod.syncHaalJournalFileToDb(file);
        return json(200, { success: true, traceId, data: { synced: true, ...result } });
      } catch (cause) {
        const msg = cause instanceof Error ? cause.message : "HAAL_JOURNAL_SYNC_FAILED";
        return error(500, "HAAL_JOURNAL_SYNC_FAILED", msg);
      }
    }

    if (method === "GET" && route === "haal/journal/db") {
      if (env.HAAL_ALLOW_JOURNAL_SYNC !== "true") return error(403, "HAAL_JOURNAL_DB_DISABLED");
      try {
        const mod = await import("./haal/journal-db.ts");
        const db = new mod.PgHaalJournal();
        const verification = await db.verify();
        const items = await db.tail(100);
        return json(200, { success: true, traceId, data: { verification, items } });
      } catch (cause) {
        const msg = cause instanceof Error ? cause.message : "HAAL_JOURNAL_DB_ERROR";
        return error(500, "HAAL_JOURNAL_DB_ERROR", msg);
      }
    }

    if (method === "GET" && route === "wiring") {
      return json(200, { success: true, traceId, data: getIsabellaWiringStatus({ env, corpus, now: now() }) });
    }

    if (method === "POST" && route === "orchestrate") {
      const body = await readBody(request);
      if (!body.ok) return body.response;
      if (!isRecord(body.value) || typeof body.value.message !== "string" || !body.value.message.trim()) {
        return error(422, "INVALID_ORCHESTRATION_REQUEST");
      }
      const message = body.value.message.trim().slice(0, 4000);
      const result = await orchestrateIsabella({
        message,
        purpose: typeof body.value.purpose === "string" ? body.value.purpose.slice(0, 160) : undefined,
        
      }, { env, corpus, now: now() });
      return json(200, { success: true, traceId, data: result });
    }

    return error(404, "ISABELLA_ROUTE_NOT_FOUND");
  } catch {
    return error(500, "ISABELLA_INTERNAL_ERROR");
  }
}









