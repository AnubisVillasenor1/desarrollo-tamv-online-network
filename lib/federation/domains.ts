/**
 * Capacidades de dominio para las siete federaciones del perfil operativo v2.
 *
 * Cada handler es determinista, acotado y fail-closed. Implementan la lógica
 * local declarada para cada federación; NINGUNO acredita nodos vivos, claves
 * registradas, migraciones aplicadas, despliegue ni producción. Las integraciones
 * externas (OIDC, gateway LLM, liquidación económica, RAG durable) siguen
 * documentadas como no verificadas hasta contar con evidencia real.
 */
import { timingSafeEqual, verify as verifyEd25519 } from "node:crypto";
import { readFileSync } from "node:fs";
import { canonicalJson, sha256Hex } from "../msr/v2/canonical.ts";
import {
  CANONICAL_FEDERATION_CODES,
  CANONICAL_FEDERATION_TASKS,
  isFederationTaskAllowed,
  parseFederationRegistry,
  type CanonicalFederationCode,
  type CanonicalFederationTask,
  type CanonicalFederationRegistry,
} from "./canonical-registry.ts";
import { createFederationEvent, FederationEventError, type FederationEvent, type FederationEventInput } from "./events.ts";

export interface DomainMetadata {
  code: CanonicalFederationCode;
  id: string;
  name: string;
  responsibility: string;
  handler: string;
  implemented: true;
  grantsAuthority: false;
  operationalVerification: "UNVERIFIED";
}

export const FEDERATION_DOMAIN_METADATA: readonly DomainMetadata[] = [
  {
    code: "F1", id: "fed.identity-sovereignty", name: "Identidad y Soberanía",
    responsibility: "Identidad digital, credenciales, firma, control de usuarios y agentes; separación de datos personales.",
    handler: "identitySovereignty", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
  {
    code: "F2", id: "fed.governance-policy", name: "Gobernanza y Políticas",
    responsibility: "RBAC/ABAC, políticas constitucionales, coordinación, contratos, autorización y auditoría.",
    handler: "governancePolicy", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
  {
    code: "F3", id: "fed.compute-infrastructure", name: "Cómputo e Infraestructura",
    responsibility: "Nodos, cómputo distribuido, contenedores, GPU, cuotas y aislamiento de ejecución.",
    handler: "computeInfrastructure", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
  {
    code: "F4", id: "fed.knowledge-memory", name: "Conocimiento y Memoria",
    responsibility: "Fuentes, corpus, ontología, recuperación, linaje de datos y BookPI.",
    handler: "knowledgeMemory", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
  {
    code: "F5", id: "fed.cognitive-systems", name: "Sistemas Cognitivos",
    responsibility: "Isabella AI, razonamiento, inferencia, planificación y evaluación de agentes.",
    handler: "cognitiveSystems", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
  {
    code: "F6", id: "fed.network-economy", name: "Red y Economía",
    responsibility: "Mensajería federada, medición económica y liquidación con contratos verificables.",
    handler: "networkEconomy", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
  {
    code: "F7", id: "fed.applications-interaction", name: "Aplicaciones e Interacción",
    responsibility: "Interfaces, aplicaciones, CLI, voz y canales de interacción con consentimiento.",
    handler: "applicationsInteraction", implemented: true, grantsAuthority: false, operationalVerification: "UNVERIFIED",
  },
];

export interface DomainEvaluationContext {
  now?: string;
  env?: Readonly<Record<string, string | undefined>>;
  registry?: CanonicalFederationRegistry;
  loadCorpus?: () => string;
}

export interface DomainEvaluation {
  federationCode: CanonicalFederationCode;
  domain: string;
  status: "evaluated" | "denied" | "unavailable";
  grantsAuthority: false;
  operationalVerification: "UNVERIFIED";
  checkedAt: string;
  digest: string;
  result?: Record<string, unknown>;
  reasonCode?: string;
  detail?: string;
}

export class DomainEvaluationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 422) {
    super(message);
    this.name = "DomainEvaluationError";
    this.code = code;
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function boundedString(value: unknown, label: string, pattern: RegExp): string {
  if (typeof value !== "string" || !pattern.test(value)) {
    throw new DomainEvaluationError("DOMAIN_FIELD_INVALID", `${label} no cumple el contrato del dominio.`);
  }
  return value;
}

function safeBase64(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length > 512 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(value)) {
    throw new DomainEvaluationError("DOMAIN_FIELD_INVALID", `${label} debe estar en base64 válido y acotado.`);
  }
  return value;
}

function buildEvaluation(
  code: CanonicalFederationCode,
  domain: string,
  checkedAt: string,
  body: { status: "evaluated"; result: Record<string, unknown> }
    | { status: "denied" | "unavailable"; reasonCode: string; detail: string },
): DomainEvaluation {
  return Object.freeze({
    federationCode: code,
    domain,
    ...body,
    grantsAuthority: false,
    operationalVerification: "UNVERIFIED",
    checkedAt,
    digest: `sha256:${sha256Hex(canonicalJson({ federationCode: code, domain, ...body }))}`,
  });
}

const PII_FIELDS = new Set([
  "email", "phone", "telefono", "address", "direccion", "curp", "rfc",
  "birthdate", "fecha_nacimiento", "fullname", "nombre_completo", "ip", "ssn",
]);

/** F1: verifica una attestation Ed25519 local y la separación de datos personales. */
export function identitySovereignty(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  const deny = (reasonCode: string, detail: string) =>
    buildEvaluation("F1", "identity.attest", checkedAt, { status: "denied", reasonCode, detail });

  const identityId = boundedString(input.identityId, "identityId", /^[A-Za-z0-9._:-]{1,128}$/u);
  const publicKeyPem = typeof input.publicKeyPem === "string" ? input.publicKeyPem : "";
  const message = typeof input.message === "string" ? input.message : "";
  if (publicKeyPem.length > 2_048 || !publicKeyPem.includes("BEGIN PUBLIC KEY")) {
    return deny("F1_PUBLIC_KEY_INVALID", "Se requiere una clave pública Ed25519 en formato PEM.");
  }
  if (!message || message.length > 8_192) return deny("F1_MESSAGE_INVALID", "El mensaje attestado está vacío o excede el límite.");
  const signature = safeBase64(input.signatureBase64, "signatureBase64");
  const sensitiveFields = Array.isArray(input.personalDataFields) ? input.personalDataFields : [];
  if (sensitiveFields.length > 32 || sensitiveFields.some((field) => typeof field !== "string" || PII_FIELDS.has(field.toLowerCase()))) {
    return deny("F1_PERSONAL_DATA_BOUNDARY_VIOLATION", "La attestation no puede transportar datos personales identificables.");
  }
  if (Object.keys(input).some((key) => PII_FIELDS.has(key.toLowerCase()))) {
    return deny("F1_PERSONAL_DATA_BOUNDARY_VIOLATION", "El sobre de la attestation incluye campos personales prohibidos.");
  }
  let signatureValid = false;
  try {
    signatureValid = verifyEd25519(null, Buffer.from(message, "utf8"), Buffer.from(publicKeyPem, "utf8"), Buffer.from(signature, "base64"));
  } catch {
    return deny("F1_SIGNATURE_MALFORMED", "La firma o la clave no son verificables.");
  }
  if (!signatureValid) return deny("F1_SIGNATURE_INVALID", "La firma Ed25519 no corresponde al mensaje.");
  return buildEvaluation("F1", "identity.attest", checkedAt, {
    status: "evaluated",
    result: {
      identityId,
      keyAlgorithm: "ed25519",
      signatureValid: true,
      messageSha256: `sha256:${sha256Hex(message)}`,
      personalDataSegregated: true,
      oidcFederationVerified: false,
    },
  });
}

interface VersionedRule {
  id: string;
  effect: "allow" | "deny";
  roles: string[];
  actions: string[];
  resources: string[];
  expiresAt?: string;
}

/** F2: motor de políticas versionadas con denegación por defecto y deny precedence. */
export function governancePolicy(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  const deny = (reasonCode: string, detail: string) =>
    buildEvaluation("F2", "policy.evaluate", checkedAt, { status: "denied", reasonCode, detail });

  const policyVersion = boundedString(input.policyVersion, "policyVersion", /^[A-Za-z0-9._:-]{1,64}$/u);
  const action = boundedString(input.action, "action", /^[A-Za-z0-9._:-]{1,128}$/u);
  const resource = boundedString(input.resource, "resource", /^[A-Za-z0-9._:\/-]{1,160}$/u);
  if (!isRecord(input.actor) || typeof input.actor.id !== "string" || !Array.isArray(input.actor.roles) ||
      input.actor.roles.length === 0 || input.actor.roles.length > 16 ||
      input.actor.roles.some((role) => typeof role !== "string" || !/^[A-Za-z0-9._:-]{1,64}$/u.test(role))) {
    return deny("F2_ACTOR_INVALID", "El actor debe declarar un id y roles acotados.");
  }
  if (!Array.isArray(input.rules) || input.rules.length === 0 || input.rules.length > 64) {
    return deny("F2_POLICY_EMPTY", "Se requiere un conjunto versionado de 1 a 64 reglas.");
  }
  const nowMs = Date.parse(checkedAt);
  const parsedRules: VersionedRule[] = [];
  for (const candidate of input.rules) {
    if (!isRecord(candidate) || typeof candidate.id !== "string" || !/^[A-Za-z0-9._:-]{1,64}$/u.test(candidate.id) ||
        (candidate.effect !== "allow" && candidate.effect !== "deny") ||
        !Array.isArray(candidate.roles) || !Array.isArray(candidate.actions) || !Array.isArray(candidate.resources) ||
        candidate.roles.some((item) => typeof item !== "string") ||
        candidate.actions.some((item) => typeof item !== "string") ||
        candidate.resources.some((item) => typeof item !== "string")) {
      return deny("F2_RULE_SCHEMA_INVALID", "Una regla no cumple el esquema de política versionada.");
    }
    if (candidate.expiresAt !== undefined) {
      if (typeof candidate.expiresAt !== "string" || !Number.isFinite(Date.parse(candidate.expiresAt))) {
        return deny("F2_RULE_EXPIRY_INVALID", "La expiración de una regla no es válida.");
      }
      if (Date.parse(candidate.expiresAt) <= nowMs) continue;
    }
    parsedRules.push(candidate as unknown as VersionedRule);
  }
  const actorRoles = new Set(input.actor.roles as string[]);
  const matchesPattern = (pattern: string, value: string): boolean =>
    pattern === value || (pattern.endsWith("/*") && value.startsWith(pattern.slice(0, -1)));
  const matching = parsedRules.filter((rule) =>
    rule.roles.some((role) => actorRoles.has(role)) &&
    rule.actions.some((candidate) => matchesPattern(candidate, action)) &&
    rule.resources.some((candidate) => matchesPattern(candidate, resource)),
  );
  const explicitDeny = matching.find((rule) => rule.effect === "deny");
  const explicitAllow = matching.find((rule) => rule.effect === "allow");
  const allow = !explicitDeny && Boolean(explicitAllow);
  return buildEvaluation("F2", "policy.evaluate", checkedAt, {
    status: "evaluated",
    result: {
      allow,
      policyVersion,
      policyDigest: `sha256:${sha256Hex(canonicalJson({ policyVersion, rules: parsedRules }))}`,
      matchedRuleId: explicitDeny?.id ?? explicitAllow?.id ?? null,
      effect: explicitDeny ? "deny" : explicitAllow ? "allow" : "default_deny",
      enforcementPoint: "local-domain-module",
    },
  });
}

/** F3: verificación de tarea permitida y cupo/aislamiento de ejecución local. */
export function computeInfrastructure(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  const deny = (reasonCode: string, detail: string) =>
    buildEvaluation("F3", "compute.quota", checkedAt, { status: "denied", reasonCode, detail });

  const registry = context.registry ?? parseFederationRegistry(
    JSON.parse(readFileSync(new URL("../../config/federations/registry.v2.json", import.meta.url), "utf8")),
  );
  const code = boundedString(input.federationCode, "federationCode", /^F[1-7]$/u) as CanonicalFederationCode;
  const taskType = boundedString(input.taskType, "taskType", /^[A-Za-z0-9._-]{1,64}$/u);
  if (!(CANONICAL_FEDERATION_TASKS as readonly string[]).includes(taskType) ||
      !isFederationTaskAllowed(registry, code, taskType as CanonicalFederationTask)) {
    return deny("F3_TASK_NOT_ALLOWED", `La federación ${code} no tiene autorizada la tarea ${taskType} en el perfil v2.`);
  }
  const nodeId = boundedString(input.nodeId, "nodeId", /^[A-Za-z0-9._:-]{1,128}$/u);
  const isolationTag = boundedString(input.isolationTag, "isolationTag", /^[a-z0-9._-]{1,64}$/u);
  const activeLeases = input.activeLeases;
  const maxLeasesPerNode = input.maxLeasesPerNode;
  if (!Number.isSafeInteger(activeLeases) || (activeLeases as number) < 0 || (activeLeases as number) > 10_000 ||
      !Number.isSafeInteger(maxLeasesPerNode) || (maxLeasesPerNode as number) < 1 || (maxLeasesPerNode as number) > 10_000) {
    return deny("F3_QUOTA_INVALID", "Los cupos deben ser enteros acotados.");
  }
  if ((activeLeases as number) >= (maxLeasesPerNode as number)) {
    return deny("F3_QUOTA_EXHAUSTED", "El nodo no tiene cupo disponible para otra concesión.");
  }
  return buildEvaluation("F3", "compute.quota", checkedAt, {
    status: "evaluated",
    result: {
      federationCode: code,
      nodeId,
      taskType,
      isolationTag,
      activeLeases,
      maxLeasesPerNode,
      remainingLeases: (maxLeasesPerNode as number) - (activeLeases as number),
      allowedTasks: registry.federations.find((item) => item.code === code)?.allowedTasks ?? [],
    },
  });
}

interface LocalCorpusDocument {
  id: string;
  title: string;
  path: string;
  text: string;
  tags?: string[];
  sha256?: string;
  verified?: boolean;
}

interface LocalCorpus {
  schemaVersion: string;
  semantics: string;
  documents: LocalCorpusDocument[];
}

const STOP_WORDS = new Set(["de", "del", "la", "las", "los", "el", "en", "y", "o", "un", "una", "con", "por", "para", "que"]);

function tokenize(value: string): string[] {
  return (value.toLowerCase().match(/[a-z0-9áéíóúñü]{2,}/gu) ?? [])
    .filter((token) => !STOP_WORDS.has(token));
}

function loadLocalCorpus(): string {
  return readFileSync(new URL("../../data/isabella/corpus.json", import.meta.url), "utf8");
}

export interface KnowledgeLookupInput {
  query: string;
  limit?: number;
  pathPrefix?: string;
}

export interface KnowledgeLookupOptions {
  loadCorpus?: () => string;
}

export interface KnowledgeLookupResult {
  schema: "tamv.federation.knowledge.lookup/v1";
  query: string;
  corpusDigest: string;
  corpusSemantics: string;
  provenance: "local-versioned-corpus";
  grantsAuthority: false;
  documentCount: number;
  matches: Array<{
    id: string;
    title: string;
    path: string;
    sha256: string | null;
    verified: boolean | null;
    score: number;
    excerpt: string;
    tags: string[];
  }>;
}

/**
 * F4: ejecutor local de `knowledge.lookup` para el agente de nodo.
 * Sobre el índice reproducible `data/isabella/corpus.json`: sin red, sin RAG
 * durable ni autoridad epistémica (grantsAuthority: false).
 */
export function knowledgeMemoryLookup(
  input: KnowledgeLookupInput,
  options: KnowledgeLookupOptions = {},
): KnowledgeLookupResult {
  if (typeof input?.query !== "string" || input.query.trim().length < 2 || input.query.length > 200) {
    throw new DomainEvaluationError("F4_QUERY_INVALID", "La consulta debe tener entre 2 y 200 caracteres.");
  }
  const limit = input.limit ?? 5;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10) {
    throw new DomainEvaluationError("F4_LIMIT_INVALID", "El límite debe estar entre 1 y 10.");
  }
  if (input.pathPrefix !== undefined &&
      (typeof input.pathPrefix !== "string" || input.pathPrefix.length > 160 || /[\x00-\x1f]|\.\./u.test(input.pathPrefix))) {
    throw new DomainEvaluationError("F4_PREFIX_INVALID", "El filtro de ruta no es válido.");
  }
  const raw = (options.loadCorpus ?? loadLocalCorpus)();
  let corpus: LocalCorpus;
  try {
    corpus = JSON.parse(raw) as LocalCorpus;
  } catch {
    throw new DomainEvaluationError("F4_CORPUS_UNAVAILABLE", "El corpus local no es JSON válido.", 503);
  }
  if (!isRecord(corpus) || !Array.isArray(corpus.documents) || typeof corpus.semantics !== "string") {
    throw new DomainEvaluationError("F4_CORPUS_INVALID", "El corpus local no cumple el esquema esperado.", 503);
  }
  const queryTokens = [...new Set(tokenize(input.query))].slice(0, 24);
  if (queryTokens.length === 0) {
    throw new DomainEvaluationError("F4_QUERY_INVALID", "La consulta no contiene términos indexables.");
  }
  const prefix = input.pathPrefix ?? "";
  const scored = corpus.documents
    .filter((doc) => isRecord(doc) && typeof doc.path === "string" && doc.path.startsWith(prefix))
    .map((doc) => {
      const title = typeof doc.title === "string" ? doc.title : doc.path;
      const text = typeof doc.text === "string" ? doc.text : "";
      const tags = Array.isArray(doc.tags) ? doc.tags.filter((tag): tag is string => typeof tag === "string") : [];
      const haystack = `${doc.path} ${title} ${tags.join(" ")} ${text}`.toLowerCase();
      const score = queryTokens.reduce((sum, token) => sum + (haystack.includes(token) ? 1 : 0), 0);
      return { doc, title, text, tags, score };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score || (left.doc.path < right.doc.path ? -1 : left.doc.path > right.doc.path ? 1 : 0))
    .slice(0, limit);

  return {
    schema: "tamv.federation.knowledge.lookup/v1",
    query: input.query.trim(),
    corpusDigest: `sha256:${sha256Hex(raw)}`,
    corpusSemantics: corpus.semantics,
    provenance: "local-versioned-corpus",
    grantsAuthority: false,
    documentCount: corpus.documents.length,
    matches: scored.map(({ doc, title, text, tags, score }) => {
      const lower = text.toLowerCase();
      const firstHit = queryTokens.map((token) => lower.indexOf(token)).filter((position) => position >= 0).sort((a, b) => a - b)[0] ?? 0;
      const start = Math.max(0, firstHit - 80);
      const excerpt = text.slice(start, start + 280).replace(/\s+/gu, " ").trim();
      return {
        id: typeof doc.id === "string" ? doc.id : doc.path,
        title: title.slice(0, 200),
        path: doc.path,
        sha256: typeof doc.sha256 === "string" ? doc.sha256 : null,
        verified: typeof doc.verified === "boolean" ? doc.verified : null,
        score,
        excerpt,
        tags: tags.slice(0, 8),
      };
    }),
  };
}

export function knowledgeMemory(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  try {
    const result = knowledgeMemoryLookup({
      query: String(input.query ?? ""),
      ...(input.limit !== undefined ? { limit: input.limit as number } : {}),
      ...(input.pathPrefix !== undefined ? { pathPrefix: input.pathPrefix as string } : {}),
    }, { ...(context.loadCorpus ? { loadCorpus: context.loadCorpus } : {}) });
    return buildEvaluation("F4", "knowledge.lookup", checkedAt, { status: "evaluated", result: result as unknown as Record<string, unknown> });
  } catch (error) {
    if (error instanceof DomainEvaluationError) {
      return buildEvaluation("F4", "knowledge.lookup", checkedAt, {
        status: error.status === 503 ? "unavailable" : "denied",
        reasonCode: error.code,
        detail: error.message,
      });
    }
    return buildEvaluation("F4", "knowledge.lookup", checkedAt, {
      status: "unavailable", reasonCode: "F4_CORPUS_UNAVAILABLE", detail: "No se pudo leer el corpus local.",
    });
  }
}

/** F5: compuerta de consentimiento/aprobración y preflight del gateway cognitivo. */
export function cognitiveSystems(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  const deny = (reasonCode: string, detail: string, status: "denied" | "unavailable" = "denied") =>
    buildEvaluation("F5", "isabella.inference.preflight", checkedAt, { status, reasonCode, detail });

  if (input.consentGranted !== true || input.humanApproved !== true) {
    return deny("F5_CONSENT_OR_APPROVAL_REQUIRED", "La inferencia requiere consentimiento y aprobación humana explícitos.");
  }
  const message = typeof input.message === "string" ? input.message.trim() : "";
  if (!message || message.length > 8_000) return deny("F5_MESSAGE_INVALID", "El mensaje está vacío o excede 8.000 caracteres.");
  const model = typeof input.model === "string" && input.model
    ? input.model
    : "openai/gpt-5.4-mini";
  if (!/^[a-z0-9][a-z0-9._-]{0,63}\/[a-z0-9][a-z0-9._:-]{0,127}$/iu.test(model)) {
    return deny("F5_MODEL_INVALID", "Se requiere un identificador provider/model válido.");
  }
  const env = context.env ?? process.env;
  const token = env.TAMV_ISABELLA_EXECUTOR_TOKEN;
  if (!token || token.length < 32) {
    return deny("F5_GATEWAY_NOT_CONFIGURED", "El token del gateway cognitivo no está configurado; no se ejecuta inferencia.", "unavailable");
  }
  return buildEvaluation("F5", "isabella.inference.preflight", checkedAt, {
    status: "evaluated",
    result: {
      preflightAccepted: true,
      model,
      messageSha256: `sha256:${sha256Hex(message)}`,
      consentGranted: true,
      humanApproved: true,
      inferenceVerified: false,
      note: "Preflight local; no realiza llamada al modelo ni acredita inferencia externa.",
    },
  });
}

/** F6: recibo de evento de bandeja de salida federada con idempotencia y sin liquidación. */
export function networkEconomy(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  try {
    const eventInput = input.event;
    if (!isRecord(eventInput)) {
      throw new DomainEvaluationError("F6_EVENT_INVALID", "Se requiere un evento para emitir el recibo.");
    }
    const event: FederationEvent = createFederationEvent(eventInput as unknown as FederationEventInput);
    return buildEvaluation("F6", "outbox.receipt", checkedAt, {
      status: "evaluated",
      result: {
        receipt: event as unknown as Record<string, unknown>,
        settlementVerified: false,
        ledgerMode: "canonical-event-receipt",
        note: "Recibo canónico local; no implica mensajería entregada ni liquidación económica.",
      },
    });
  } catch (error) {
    return buildEvaluation("F6", "outbox.receipt", checkedAt, {
      status: "denied",
      reasonCode: error instanceof DomainEvaluationError || error instanceof FederationEventError ? error.code : "F6_EVENT_INVALID",
      detail: error instanceof Error ? error.message : "El evento no cumple el contrato v1.",
    });
  }
}

const INTERACTION_SCOPES = new Set(["read.status", "federation.echo", "knowledge.lookup", "interaction.reply"]);

/** F7: normalización acotada y compuerta de consentimiento para apps, CLI y voz. */
export function applicationsInteraction(
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  const checkedAt = context.now ?? new Date().toISOString();
  const deny = (reasonCode: string, detail: string) =>
    buildEvaluation("F7", "interaction.normalize", checkedAt, { status: "denied", reasonCode, detail });

  const surface = boundedString(input.surface, "surface", /^(web|cli|voice)$/u);
  const channelId = boundedString(input.channelId, "channelId", /^[A-Za-z0-9._:-]{1,128}$/u);
  if (input.consentGranted !== true) {
    return deny("F7_CONSENT_REQUIRED", "La interacción requiere consentimiento explícito.");
  }
  if (!Array.isArray(input.scopes) || input.scopes.length === 0 || input.scopes.length > 4 ||
      input.scopes.some((scope) => typeof scope !== "string" || !INTERACTION_SCOPES.has(scope))) {
    return deny("F7_UNKNOWN_SCOPE", "Los alcances declarados no están registrados o exceden el límite.");
  }
  const message = typeof input.message === "string" ? input.message : "";
  if (!message.trim() || message.length > 8_000) return deny("F7_MESSAGE_INVALID", "El mensaje está vacío o excede el límite.");
  const normalized = message.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/gu, "").replace(/\s+/gu, " ").trim().slice(0, 4_000);
  return buildEvaluation("F7", "interaction.normalize", checkedAt, {
    status: "evaluated",
    result: {
      surface,
      channelId,
      grantedScopes: [...new Set(input.scopes as string[])],
      normalizedMessage: normalized,
      messageSha256: `sha256:${sha256Hex(normalized)}`,
      redacted: normalized !== message,
      grantsAuthority: false,
    },
  });
}

const HANDLERS = {
  F1: identitySovereignty,
  F2: governancePolicy,
  F3: computeInfrastructure,
  F4: knowledgeMemory,
  F5: cognitiveSystems,
  F6: networkEconomy,
  F7: applicationsInteraction,
} as const;

export function evaluateFederationDomain(
  code: CanonicalFederationCode,
  input: Record<string, unknown>,
  context: DomainEvaluationContext = {},
): DomainEvaluation {
  if (!(CANONICAL_FEDERATION_CODES as readonly string[]).includes(code)) {
    throw new DomainEvaluationError("DOMAIN_UNKNOWN_FEDERATION", "Código de federación desconocido.");
  }
  return HANDLERS[code](input, context);
}

export function timingSafeTokenEqual(expected: string, provided: string): boolean {
  const left = Buffer.from(expected, "utf8");
  const right = Buffer.from(provided, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
