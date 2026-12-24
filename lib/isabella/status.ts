/**
 * Estado veraz de Isabella (Fase 2): corpus local, inferencia externa, ML y
 * latencia medida en el propio proceso. No afirma producción: mide una
 * búsqueda y una respuesta extractiva reales sobre el corpus cargado y
 * declara `not_configured` cuando falta una credencial, sin simularla.
 */
import { externalInferenceConfigured } from "../api/capabilities.ts";
import { answerQuestion } from "./answer.ts";
import { loadCorpus } from "./api.ts";
import { searchCorpus } from "./orion.ts";
import type { Corpus } from "./types.ts";

type Env = Readonly<Record<string, string | undefined>>;

export interface IsabellaStatus {
  status: "ready" | "not_ready";
  service: "isabella";
  corpus: { state: "available" | "unavailable"; documents: number | null };
  localModes: { ask: "available" | "unavailable"; search: "available" | "unavailable" };
  externalInference: "configured" | "not_configured";
  ml: { train: string; review: string; predict: string };
  crown: { version: string; sixthFactor: string; sixthFactorApproval: "not_approved" };
  latencyMs: { corpusLoad: number; search: number | null; ask: number | null };
  timestamp: string;
}

const PROBE_QUERY = "METAVERSO TAMV federaciones";

function configured(env: Env, name: string, minLength = 1): boolean {
  const value = env[name];
  return typeof value === "string" && value.trim().length >= minLength;
}

export function buildIsabellaStatus(input: {
  env: Env;
  corpus: Corpus | null;
  corpusLoadMs: number;
  now?: () => number;
  timestamp?: string;
}): IsabellaStatus {
  const now = input.now ?? (() => performance.now());
  let searchMs: number | null = null;
  let askMs: number | null = null;
  if (input.corpus) {
    const searchStart = now();
    searchCorpus(input.corpus, { query: PROBE_QUERY, limit: 3 });
    searchMs = Math.max(0, now() - searchStart);
    const askStart = now();
    answerQuestion(input.corpus, "¿Qué es el METAVERSO TAMV?");
    askMs = Math.max(0, now() - askStart);
  }
  const corpusAvailable = input.corpus !== null;
  return {
    status: corpusAvailable ? "ready" : "not_ready",
    service: "isabella",
    corpus: {
      state: corpusAvailable ? "available" : "unavailable",
      documents: input.corpus ? input.corpus.documents.length : null,
    },
    localModes: {
      ask: corpusAvailable ? "available" : "unavailable",
      search: corpusAvailable ? "available" : "unavailable",
    },
    externalInference: externalInferenceConfigured(input.env) ? "configured" : "not_configured",
    ml: {
      train: configured(input.env, "ISABELLA_ML_TRAIN_TOKEN", 32) ? "configured" : "not_configured",
      review: configured(input.env, "ISABELLA_ML_REVIEW_TOKEN", 32) && configured(input.env, "ISABELLA_ML_REVIEWER_ID", 3)
        ? "configured" : "not_configured",
      predict: configured(input.env, "ISABELLA_ML_INFERENCE_TOKEN", 32) ? "configured" : "not_configured",
    },
    crown: { version: "TAMV-CROWN-V2-6F", sixthFactor: "V=VALIDITY", sixthFactorApproval: "not_approved" },
    latencyMs: {
      corpusLoad: Math.max(0, input.corpusLoadMs),
      search: searchMs === null ? null : Number(searchMs.toFixed(2)),
      ask: askMs === null ? null : Number(askMs.toFixed(2)),
    },
    timestamp: input.timestamp ?? new Date().toISOString(),
  };
}

export function measureIsabellaStatus(env: Env = process.env): IsabellaStatus {
  const started = performance.now();
  const corpus = loadCorpus();
  return buildIsabellaStatus({ env, corpus, corpusLoadMs: performance.now() - started });
}
