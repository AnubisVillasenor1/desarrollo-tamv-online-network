/**
 * Orquestador determinista de Isabella.
 *
 * Conecta piezas reales del sistema TAMV (LUMEN, rutas de intención, corpus
 * local, misión/auditoría, federación y estado de capacidades) en una sola
 * respuesta trazable. No ejecuta agentes externos, no abre red, no afirma
 * autonomía ni certificación. La inferencia de modelo externo sigue siendo
 * una ruta separada y gobernada.
 */
import { answerQuestion } from "./answer.ts";
import { federationMap } from "./federation.ts";
import { evaluateAction, routeIntent } from "./lumen.ts";
import { sha256Hex, canonicalJson } from "./mnemos.ts";
import { loadModelConfig } from "./model/config.ts";
import { SUPPORTED_LANGUAGES } from "./languages.ts";
import type { Corpus, DataClass, RiskLevel } from "./types.ts";
import registry from "../../data/isabella/capabilities.json" with { type: "json" };

export interface IsabellaWiringStatus {
  schema: "tamv.isabella.wiring.v1";
  status: "partial";
  operationalVerification: "UNVERIFIED";
  timestamp: string;
  connections: {
    corpus: { connected: boolean; documents?: number; sha256?: string; version?: string };
    model: { configured: boolean; provider: "vercel_ai_gateway" | "none"; modelId?: string };
    missionStore: { mode: "file" | "db"; configured: boolean };
    federation: ReturnType<typeof federationMap>;
    capabilities: {
      total: number;
      implemented: number;
      partial: number;
      notImplemented: number;
    };
    publicAsk: { languages: number; defaultLanguage: string };
    routes: { isaApi: string[]; nextRoutes: string[] };
  };
  limits: string[];
}

export interface OrchestrateInput {
  message: string;
  purpose?: string;
  dataClasses?: DataClass[];
  consentGranted?: boolean;
  humanApproved?: boolean;
  riskLevel?: RiskLevel;
}

export interface OrchestrateResult {
  schema: "tamv.isabella.orchestration.v1";
  status: "answered" | "blocked" | "no_evidence";
  traceId: string;
  timestamp: string;
  intent: {
    input: string;
    routedSkill: string;
    humanReview: boolean;
  };
  governance: {
    decision: string;
    rationale: string;
    requiresHumanReview: boolean;
  };
  answer: {
    text: string;
    confidence: string;
    sources: Array<{ path: string; section: string | null }>;
    gaps: string[];
  };
  wiring: {
    corpusConnected: boolean;
    modelConfigured: boolean;
    federationSummary: ReturnType<typeof federationMap>["summary"];
  };
  limits: string[];
}

function summarizeCapabilities() {
  const capabilities = registry.capabilities as Array<{ status: string }>;
  const count = (status: string) => capabilities.filter((item) => item.status === status).length;
  return {
    total: capabilities.length,
    implemented: count("implemented"),
    partial: count("partial"),
    notImplemented: count("not_implemented"),
  };
}

export function getIsabellaWiringStatus(options: {
  env?: Readonly<Record<string, string | undefined>>;
  corpus?: Corpus | null;
  now?: Date;
} = {}): IsabellaWiringStatus {
  const env = options.env ?? process.env;
  const now = options.now ?? new Date();
  const corpus = options.corpus ?? null;
  const model = loadModelConfig(env);
  const missionMode = (env.ISABELLA_MISSION_STORE_MODE ?? "").trim().toLowerCase() === "db" ? "db" : "file";

  const corpusAny = corpus as (Corpus & { sha256?: string; version?: string }) | null;
  return {
    schema: "tamv.isabella.wiring.v1",
    status: "partial",
    operationalVerification: "UNVERIFIED",
    timestamp: now.toISOString(),
    connections: {
      corpus: corpusAny
        ? { connected: true, documents: corpusAny.documents.length, sha256: corpusAny.sha256, version: corpusAny.version }
        : { connected: false },
      model: model.ok
        ? { configured: true, provider: "vercel_ai_gateway", modelId: model.config.model }
        : { configured: false, provider: "none" },
      missionStore: { mode: missionMode, configured: missionMode === "db" ? Boolean(env.DATABASE_URL) : true },
      federation: federationMap(),
      capabilities: summarizeCapabilities(),
      publicAsk: { languages: SUPPORTED_LANGUAGES.length, defaultLanguage: "es" },
      routes: {
        isaApi: ["GET /api/v1/isabella/status", "GET /api/v1/isabella/wiring", "POST /api/v1/isabella/orchestrate", "POST /api/v1/isabella/model/chat", "POST /api/v1/isabella/mission/plan", "POST /api/v1/isabella/cognitive/decision"],
        nextRoutes: ["GET /api/isabella/status", "POST /api/isabella/orchestrate", "POST /api/isabella/ask", "POST /api/isabella/chat", "POST /api/isabella/search", "POST /api/public/ask"],
      },
    },
    limits: [
      "Estado de cableado calculado localmente; no prueba disponibilidad de red, DB, proveedor externo ni despliegue.",
      "El orquestador compone servicios internos deterministas; no coordina agentes distribuidos autónomos.",
      "La inferencia de modelo externo sigue dependiendo de configuración, consentimiento y compuertas separadas.",
      "Sin DATABASE_URL/credenciales reales, la persistencia PostgreSQL y proveedores externos quedan UNVERIFIED.",
    ],
  };
}



export async function orchestrateIsabella(
  input: OrchestrateInput,
  options: { env?: Readonly<Record<string, string | undefined>>; corpus?: Corpus | null; now?: Date } = {},
): Promise<OrchestrateResult> {
  const env = options.env ?? process.env;
  const now = options.now ?? new Date();
  const traceId = "orch_" + sha256Hex(canonicalJson({ message: input.message, t: now.toISOString() })).slice(0, 24);
  const corpus = options.corpus ?? null;
  const routed = routeIntent(input.message);
  const governance = evaluateAction({
    skillId: routed.skillId,
    action: "orchestrate",
    target: "isabella:orchestrator",
    dataClasses: input.dataClasses ?? ["public"],
    consentGranted: input.consentGranted ?? true,
    humanApproved: input.humanApproved ?? false,
    reversible: true,
    territorialImpact: "low",
    riskLevel: input.riskLevel ?? (routed.humanReview ? "medium" : "low"),
  });

  const answer = corpus
    ? answerQuestion(corpus, input.message)
    : { answer: "El corpus local de Isabella no está disponible. No se infiere evidencia.", confidence: "ninguna" as const, sources: [], gaps: ["corpus_missing"], intent: "no_evidence" as const };

  const blocked = governance.decision === "block";
  const status: OrchestrateResult["status"] = blocked ? "blocked" : (answer.sources.length > 0 ? "answered" : "no_evidence");
  const model = loadModelConfig(env);

  return {
    schema: "tamv.isabella.orchestration.v1",
    status,
    traceId,
    timestamp: now.toISOString(),
    intent: {
      input: input.message,
      routedSkill: routed.skillId,
      humanReview: routed.humanReview,
    },
    governance: {
      decision: governance.decision,
      rationale: governance.rationale,
      requiresHumanReview: governance.requiresHumanReview,
    },
    answer: {
      text: answer.answer,
      confidence: answer.confidence,
      sources: answer.sources.map((source) => ({ path: source.path, section: source.section })),
      gaps: answer.gaps,
    },
    wiring: {
      corpusConnected: Boolean(corpus),
      modelConfigured: model.ok,
      federationSummary: federationMap().summary,
    },
    limits: [
      "Orquestación determinista local: no ejecuta agentes externos ni llamadas de red.",
      "La respuesta usa corpus local extractivo; el modelo externo no se invoca en este endpoint.",
      "El registro de misión es trazabilidad operativa local/DB según configuración; no es auditoría legal.",
    ],
  };
}
