#!/usr/bin/env node
/**
 * Latencia local medida de Isabella (Fase 2): corpus, búsqueda lexical y
 * respuesta extractiva en este proceso. No es una métrica de producción ni
 * de red; sirve como evidencia reproducible local.
 * Uso: node --experimental-strip-types scripts/isabella-latency.mjs [--rounds N]
 */
import { performance } from "node:perf_hooks";

import { answerQuestion } from "../lib/isabella/answer.ts";
import { loadCorpus } from "../lib/isabella/api.ts";
import { searchCorpus } from "../lib/isabella/orion.ts";

const args = process.argv.slice(2);
const roundsIndex = args.indexOf("--rounds");
const rounds = roundsIndex >= 0 ? Number(args[roundsIndex + 1]) : 20;
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 500) {
  console.error("--rounds debe ser un entero entre 1 y 500");
  process.exit(2);
}

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const pick = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  return {
    rounds: sorted.length,
    minMs: Number(sorted[0].toFixed(2)),
    p50Ms: Number(pick(0.5).toFixed(2)),
    p95Ms: Number(pick(0.95).toFixed(2)),
    maxMs: Number(sorted.at(-1).toFixed(2)),
  };
}

const loadStart = performance.now();
const corpus = loadCorpus();
const corpusLoadMs = performance.now() - loadStart;
if (!corpus) {
  console.error(JSON.stringify({ status: "not_ready", reason: "corpus_unavailable" }));
  process.exit(1);
}

// Calentamiento: la primera pasada construye índices; se declara y no se mide.
searchCorpus(corpus, { query: "METAVERSO TAMV federaciones", limit: 5 });
answerQuestion(corpus, "¿Qué es el METAVERSO TAMV?");

const searchSamples = [];
const askSamples = [];
for (let i = 0; i < rounds; i += 1) {
  let start = performance.now();
  searchCorpus(corpus, { query: "METAVERSO TAMV federaciones", limit: 5 });
  searchSamples.push(performance.now() - start);
  start = performance.now();
  answerQuestion(corpus, "¿Qué es el METAVERSO TAMV?");
  askSamples.push(performance.now() - start);
}

console.log(JSON.stringify({
  scope: "local in-process measurement after 1 warmup round; not production or network latency",
  documents: corpus.documents.length,
  corpusLoadMs: Number(corpusLoadMs.toFixed(2)),
  search: stats(searchSamples),
  ask: stats(askSamples),
}, null, 2));
