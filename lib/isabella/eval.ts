/**
 * Arnés de evaluación reproducible del ML local de Isabella.
 *
 * Conjunto fijo de consultas contra el corpus versionado y un dataset
 * sintético declarado para el clasificador nativo. Mide lo que el sistema
 * hace hoy — acierto de la fuente citada, intención, tasa de fallback
 * (no_evidence / gaps) y latencia local p50/p95 — sin afirmar veracidad ni
 * rendimiento en producción: son números de esta máquina y este corpus.
 *
 * Reproducir: `node --experimental-strip-types scripts/isabella-ml-eval.mjs`
 */
import { answerQuestion, warmAnswerIndex, type AnswerIntent } from "./answer.ts";
import {
  approveNativeMLModel,
  predictBinaryClassifier,
  trainBinaryClassifier,
  type NativeMLMetrics,
} from "./native-ml.ts";
import { searchCorpus, warmOrionIndex } from "./orion.ts";
import type { Corpus } from "./types.ts";

export interface IsabellaEvalCase {
  question: string;
  expectedIntent: AnswerIntent;
  /** Ruta que debe ser la primera fuente citada (solo intent knowledge). */
  expectedTopPath?: string;
  /** Ruta que debe aparecer entre las fuentes citadas. */
  expectedCitedPath?: string;
  /** Ruta esperada como primer artefacto de ORION, si difiere de la citada. */
  expectedSearchTopPath?: string;
}

/**
 * Casos fijos. Las rutas esperadas se verificaron contra el corpus
 * versionado; si el corpus cambia y un caso deja de acertar, el arnés lo
 * reporta como regresión en vez de mover la meta en silencio.
 */
export const ISABELLA_EVAL_CASES: readonly IsabellaEvalCase[] = [
  { question: "¿Qué es TAMV?", expectedIntent: "knowledge", expectedTopPath: "docs/community/preguntas-frecuentes.md" },
  { question: "Reglas del foro", expectedIntent: "knowledge", expectedTopPath: "docs/community/preguntas-frecuentes.md", expectedSearchTopPath: "docs/community/foro-tamv.md" },
  { question: "¿Quién puede silenciar en el foro?", expectedIntent: "knowledge", expectedTopPath: "docs/community/foro-tamv.md" },
  { question: "¿Qué es Nanolize?", expectedIntent: "knowledge", expectedTopPath: "docs/isabella/nanolize.md" },
  { question: "¿Cómo reporto una vulnerabilidad?", expectedIntent: "knowledge", expectedTopPath: "docs/community/preguntas-frecuentes.md" },
  { question: "¿Quién fundó TAMV?", expectedIntent: "knowledge", expectedTopPath: "docs/community/preguntas-frecuentes.md" },
  { question: "¿Qué es la gobernanza de TAMV?", expectedIntent: "knowledge", expectedTopPath: "docs/community/governance-charter.md", expectedSearchTopPath: "docs/encyclopedia/05-gobernanza-identidad-seguridad.md" },
  { question: "Hola", expectedIntent: "greeting" },
  { question: "¿Quién eres?", expectedIntent: "identity" },
  { question: "¿Qué puedes hacer?", expectedIntent: "capabilities", expectedCitedPath: "data/isabella/capabilities.json" },
  { question: "¿Cuál es la capital de Francia?", expectedIntent: "no_evidence" },
  { question: "receta de pastel de chocolate", expectedIntent: "no_evidence" },
  { question: "precio del bitcoin hoy", expectedIntent: "no_evidence" },
];

export interface LatencyStats {
  samples: number;
  p50Ms: number;
  p95Ms: number;
  meanMs: number;
}

export interface IsabellaEvalReport {
  schemaVersion: 1;
  corpusDocuments: number;
  answerSectionsIndexed: number;
  /** Coste de calentar índices (una vez por corpus cargado), no por consulta. */
  indexWarmupMs: number;
  cases: number;
  intentAccuracy: number;
  /** De los casos con expectedTopPath, fracción con esa ruta como primera cita. */
  citationTop1HitRate: number;
  /** De los casos con ruta esperada, fracción con la ruta entre las citas. */
  citationInSourcesRate: number;
  searchTop1HitRate: number;
  /** Fracción de casos que caen en no_evidence (fallback declarado). */
  fallbackRate: number;
  /** Fracción de casos de búsqueda que declaran gaps. */
  searchGapRate: number;
  meanCoverage: number;
  answerLatency: LatencyStats;
  searchLatency: LatencyStats;
  failures: Array<{ question: string; detail: string }>;
  nativeMl: {
    /** Dataset sintético determinista; no representa datos reales de TAMV. */
    dataset: "synthetic-deterministic-v1";
    rows: number;
    trainMs: number;
    validation: NativeMLMetrics;
    predictLatency: LatencyStats;
  };
}

function latencyStats(samplesMs: number[]): LatencyStats {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  const at = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
  const round3 = (value: number) => Math.round(value * 1_000) / 1_000;
  return {
    samples: sorted.length,
    p50Ms: round3(at(0.5)),
    p95Ms: round3(at(0.95)),
    meanMs: round3(sorted.reduce((sum, value) => sum + value, 0) / Math.max(sorted.length, 1)),
  };
}

export function runIsabellaEval(
  corpus: Corpus,
  options: { rounds?: number; cases?: readonly IsabellaEvalCase[] } = {},
): IsabellaEvalReport {
  const cases = options.cases ?? ISABELLA_EVAL_CASES;
  const rounds = Math.max(1, Math.floor(options.rounds ?? 5));

  const warmStart = performance.now();
  const answerSectionsIndexed = warmAnswerIndex(corpus);
  warmOrionIndex(corpus);
  const indexWarmupMs = Math.round((performance.now() - warmStart) * 1_000) / 1_000;

  const failures: IsabellaEvalReport["failures"] = [];
  let intentHits = 0;
  let top1Expected = 0;
  let top1Hits = 0;
  let citedExpected = 0;
  let citedHits = 0;
  let searchExpected = 0;
  let searchHits = 0;
  let fallbacks = 0;
  let searchGaps = 0;
  let coverageSum = 0;

  for (const evalCase of cases) {
    const answer = answerQuestion(corpus, evalCase.question);
    if (answer.intent === evalCase.expectedIntent) intentHits += 1;
    else failures.push({ question: evalCase.question, detail: `intent ${answer.intent} != ${evalCase.expectedIntent}` });
    if (answer.intent === "no_evidence") fallbacks += 1;
    coverageSum += answer.coverage;
    const citedPaths = answer.sources.map((source) => source.path);
    if (evalCase.expectedTopPath) {
      top1Expected += 1;
      citedExpected += 1;
      if (citedPaths[0] === evalCase.expectedTopPath) top1Hits += 1;
      else failures.push({ question: evalCase.question, detail: `top cita ${citedPaths[0] ?? "(ninguna)"} != ${evalCase.expectedTopPath}` });
      if (citedPaths.includes(evalCase.expectedTopPath)) citedHits += 1;
    }
    if (evalCase.expectedCitedPath) {
      citedExpected += 1;
      if (citedPaths.includes(evalCase.expectedCitedPath)) citedHits += 1;
      else failures.push({ question: evalCase.question, detail: `sin cita a ${evalCase.expectedCitedPath}` });
    }
    const searchTop = evalCase.expectedSearchTopPath ?? evalCase.expectedTopPath;
    const search = searchCorpus(corpus, { query: evalCase.question, limit: 5 });
    if (search.gaps.length > 0) searchGaps += 1;
    if (searchTop) {
      searchExpected += 1;
      if (search.artifacts[0]?.source === searchTop) searchHits += 1;
      else failures.push({ question: evalCase.question, detail: `top ORION ${search.artifacts[0]?.source ?? "(ninguno)"} != ${searchTop}` });
    }
  }

  const answerSamples: number[] = [];
  const searchSamples: number[] = [];
  for (let round = 0; round < rounds; round += 1) {
    for (const evalCase of cases) {
      let start = performance.now();
      answerQuestion(corpus, evalCase.question);
      answerSamples.push(performance.now() - start);
      start = performance.now();
      searchCorpus(corpus, { query: evalCase.question, limit: 5 });
      searchSamples.push(performance.now() - start);
    }
  }

  // Clasificador nativo sobre dataset sintético fijo (declarado como tal):
  // mide entrenamiento/predicción y métricas de holdout, nada más.
  const X: number[][] = [];
  const y: Array<0 | 1> = [];
  for (let i = 0; i < 200; i += 1) {
    const a = Math.sin(i) * 2;
    const b = Math.cos(i * 1.7) * 2;
    X.push([a, b, a + b]);
    y.push(a + b > 0 ? 1 : 0);
  }
  const trainStart = performance.now();
  const trained = trainBinaryClassifier({
    territoryId: "tamv-eval",
    datasetId: "synthetic-eval-v1",
    consentRef: "eval-consent",
    trainingAuthorized: true,
    featureNames: ["a", "b", "c"],
    X,
    y,
  });
  const trainMs = Math.round((performance.now() - trainStart) * 1_000) / 1_000;
  const approved = approveNativeMLModel(trained.model, {
    reviewerId: "eval-reviewer",
    rationale: "evaluacion reproducible local, dataset sintetico",
  });
  const predictSamples: number[] = [];
  for (let round = 0; round < rounds * 10; round += 1) {
    const start = performance.now();
    predictBinaryClassifier(approved, X);
    predictSamples.push(performance.now() - start);
  }

  const rate = (hits: number, total: number) => (total === 0 ? 1 : Math.round((hits / total) * 1_000) / 1_000);
  return {
    schemaVersion: 1,
    corpusDocuments: corpus.documents.length,
    answerSectionsIndexed,
    indexWarmupMs,
    cases: cases.length,
    intentAccuracy: rate(intentHits, cases.length),
    citationTop1HitRate: rate(top1Hits, top1Expected),
    citationInSourcesRate: rate(citedHits, citedExpected),
    searchTop1HitRate: rate(searchHits, searchExpected),
    fallbackRate: rate(fallbacks, cases.length),
    searchGapRate: rate(searchGaps, cases.length),
    meanCoverage: rate(coverageSum, cases.length),
    answerLatency: latencyStats(answerSamples),
    searchLatency: latencyStats(searchSamples),
    failures,
    nativeMl: {
      dataset: "synthetic-deterministic-v1",
      rows: X.length,
      trainMs,
      validation: trained.validation,
      predictLatency: latencyStats(predictSamples),
    },
  };
}
