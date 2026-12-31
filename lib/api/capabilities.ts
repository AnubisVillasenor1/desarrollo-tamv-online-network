/**
 * Descubrimiento veraz de capacidades de la API (Fase 2).
 *
 * Declara sólo superficies que existen como route handlers en este repo, con
 * su clase de acceso, límite y comportamiento fail-closed. El estado de
 * configuración se deriva de la presencia de variables (nunca de sus valores)
 * y no afirma despliegue, producción ni certificación alguna.
 */
import { API_CONTRACT_VERSION } from "./contract.ts";

export type ApiAccessClass = "public" | "same-origin" | "session" | "bearer" | "internal-bearer";

export interface ApiSurface {
  id: string;
  method: "GET" | "POST";
  path: string;
  access: ApiAccessClass;
  rateLimit: { scope: string; limit: number; windowMs: number } | null;
  failClosed: string;
}

export const API_SURFACES: readonly ApiSurface[] = [
  { id: "api.capabilities", method: "GET", path: "/api/v1/capabilities", access: "public",
    rateLimit: { scope: "api-capabilities", limit: 120, windowMs: 60_000 },
    failClosed: "503 si el limitador compartido está activo y no disponible." },
  { id: "api.health", method: "GET", path: "/api/health", access: "public", rateLimit: null,
    failClosed: "Sólo viveza del proceso; no comprueba dependencias." },
  { id: "api.health.ready", method: "GET", path: "/api/health/ready", access: "public", rateLimit: null,
    failClosed: "503 si la base de datos no responde en presupuesto o el limitador está mal configurado." },
  { id: "isabella.status", method: "GET", path: "/api/isabella/status", access: "public",
    rateLimit: { scope: "isabella-status", limit: 60, windowMs: 60_000 },
    failClosed: "503 si el corpus local no está disponible; la inferencia externa sin claves se declara not_configured, no se simula." },
  { id: "isabella.ask", method: "POST", path: "/api/isabella/ask", access: "same-origin",
    rateLimit: { scope: "isabella-ask", limit: 30, windowMs: 60_000 },
    failClosed: "403 origen cruzado; 503 sin corpus; respuesta extractiva local con fuentes citadas y vacíos declarados." },
  { id: "isabella.search", method: "POST", path: "/api/isabella/search", access: "same-origin",
    rateLimit: { scope: "isabella-search", limit: 30, windowMs: 60_000 },
    failClosed: "403 origen cruzado; 503 sin corpus o limitador no disponible; recuperación lexical determinista." },
  { id: "isabella.chat", method: "POST", path: "/api/isabella/chat", access: "session",
    rateLimit: { scope: "isabella-chat", limit: 20, windowMs: 60_000 },
    failClosed: "401 sin sesión; 503 sin token interno, sin compuerta M.U.O.-TAMV o sin credencial de inferencia externa; nunca fabrica respuesta." },
  { id: "isabella.assistant", method: "POST", path: "/api/assistant", access: "same-origin",
    rateLimit: { scope: "assistant", limit: 30, windowMs: 600_000 },
    failClosed: "403 origen cruzado; 503 MODEL_NOT_CONFIGURED sin credencial de inferencia externa." },
  { id: "isabella.internal", method: "POST", path: "/api/v1/isabella/{path}", access: "internal-bearer",
    rateLimit: { scope: "isabella-internal", limit: 60, windowMs: 60_000 },
    failClosed: "503 sin TAMV_INTERNAL_API_TOKEN válido; 401 con token incorrecto; 404 ruta interna desconocida." },
  { id: "isabella.ml.predict", method: "POST", path: "/api/v1/isabella/ml/predict", access: "bearer",
    rateLimit: { scope: "isabella-ml-inference", limit: 60, windowMs: 60_000 },
    failClosed: "503 sin token de inferencia configurado; 404 si el modelo no existe o no está APPROVED." },
  { id: "isabella.ml.train", method: "POST", path: "/api/v1/isabella/ml/train", access: "bearer",
    rateLimit: { scope: "isabella-ml-train", limit: 6, windowMs: 60_000 },
    failClosed: "503 sin token; 403 sin consentimiento de entrenamiento verificado en base de datos; el modelo nace no desplegable." },
  { id: "community.nexus", method: "GET", path: "/api/v1/community/nexus", access: "public",
    rateLimit: { scope: "community-nexus", limit: 60, windowMs: 60_000 },
    failClosed: "503 si el registro Nexus viola sus invariantes de honestidad; estado parcial/declarado, no prueba despliegue ni pagos." },
  { id: "isabella.ml.approve", method: "POST", path: "/api/v1/isabella/ml/models/{id}/approve", access: "bearer",
    rateLimit: { scope: "isabella-ml-review", limit: 12, windowMs: 60_000 },
    failClosed: "503 sin token o sin identidad de revisor; 404 si no hay modelo PENDING_REVIEW; aprobación transaccional." },
] as const;

type Env = Readonly<Record<string, string | undefined>>;

function configured(env: Env, name: string, minLength = 1): boolean {
  const value = env[name];
  return typeof value === "string" && value.trim().length >= minLength;
}

function isPlaceholderSecret(value: string): boolean {
  return /^(?:replace[-_ ]with|your[-_ ]|change[-_ ]me|changeme|example|placeholder|<[^>]+>)/iu.test(value.trim());
}

/**
 * Detects explicit Gateway credentials, not deployment identity alone.
 * Vercel OIDC can be used only with an explicit opt-in, Vercel runtime marker,
 * a sufficiently long token and an explicit model. This reports configuration
 * intent, not upstream reachability or successful inference.
 */
export function externalInferenceConfigured(env: Env): boolean {
  const apiKey = env.AI_GATEWAY_API_KEY?.trim() ?? "";
  if (apiKey.length >= 32 && !isPlaceholderSecret(apiKey)) return true;

  const oidcToken = env.VERCEL_OIDC_TOKEN?.trim() ?? "";
  const oidcOptIn = env.TAMV_ISABELLA_ALLOW_VERCEL_OIDC === "true";
  const runningOnVercel = env.VERCEL === "1";
  const explicitModel = typeof env.TAMV_ISABELLA_MODEL === "string"
    && env.TAMV_ISABELLA_MODEL.trim().length > 0;
  return oidcOptIn && runningOnVercel && explicitModel
    && oidcToken.length >= 64 && !isPlaceholderSecret(oidcToken);
}

function configuredSecret(env: Env, name: string, minLength = 6): boolean {
  const value = env[name]?.trim() ?? "";
  return value.length >= minLength && !isPlaceholderSecret(value);
}

export function buildCapabilities(env: Env, corpusAvailable: boolean) {
  const memoryEnabled = env.TAMV_ISABELLA_MEMORY_ENABLED !== "false";
  const memoryAuditConfigured = memoryEnabled
    && ["PRISMA_DATABASE_URL", "DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL", "POSTGRES_URL_NON_POOLING"]
      .some((name) => configuredSecret(env, name, 12));
  return {
    contractVersion: API_CONTRACT_VERSION,
    service: "tamv-online-network",
    ecosystem: "METAVERSO TAMV",
    federationModel: { kind: "heptafederado", federations: 7 },
    utamv: {
      nature: "academia y red de ciencia abierta",
      stateAccreditation: "sin RVOE; no emite títulos ni cédulas profesionales estatales",
    },
    openApi: "/openapi.yaml",
    errorEnvelope: {
      fields: ["success", "error", "code", "message", "requestId"],
      requestIdHeader: "X-Request-Id",
      note: "El campo histórico error se conserva como string; code es el código estable.",
    },
    isabella: {
      localCorpus: corpusAvailable ? "available" : "unavailable",
      localModes: ["ask extractivo con fuentes", "search lexical determinista"],
      externalInference: externalInferenceConfigured(env) ? "configured" : "not_configured",
      externalInferenceFailClosed:
        "Sin credencial de gateway la ruta de chat responde 503 MODEL_NOT_CONFIGURED; no hay respuesta simulada ni fallback generativo silencioso.",
      memory: {
        enabled: memoryEnabled,
        mem0: memoryEnabled && configuredSecret(env, "MEM0_API_KEY") ? "configured" : "not_configured",
        mongodb: memoryEnabled && configuredSecret(env, "MONGODB_URI", 12) ? "configured" : "not_configured",
        audit: memoryAuditConfigured ? "configured" : "not_configured",
        failMode: "fail-open: cada proveedor degrada a not_configured/unavailable/timeout sin romper el turno ni simular recuerdos; los textos se redactan antes de salir o persistir.",
      },
      ml: {
        train: configured(env, "ISABELLA_ML_TRAIN_TOKEN", 32) ? "configured" : "not_configured",
        review: configured(env, "ISABELLA_ML_REVIEW_TOKEN", 32) && configured(env, "ISABELLA_ML_REVIEWER_ID", 3)
          ? "configured" : "not_configured",
        predict: configured(env, "ISABELLA_ML_INFERENCE_TOKEN", 32) ? "configured" : "not_configured",
      },
      crown: {
        version: "TAMV-CROWN-V2-6F",
        sixthFactor: "V=VALIDITY",
        sixthFactorApproval: "not_approved",
        note: "El sexto factor V=VALIDITY está implementado en código sin aprobación expresa registrada de Edwin; no se declara aprobado.",
      },
    },
    surfaces: API_SURFACES,
    limits: [
      "Este descubrimiento describe el código del repositorio; no certifica despliegue ni disponibilidad en producción.",
      "Las rutas privadas (sesión, bearer, internas) no se publican en el OpenAPI público.",
    ],
  };
}
