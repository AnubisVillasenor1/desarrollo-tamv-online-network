#!/usr/bin/env node
/**
 * Evaluación reproducible del ML local de Isabella (ver lib/isabella/eval.ts).
 * Uso: node --experimental-strip-types scripts/isabella-ml-eval.mjs [--rounds N] [--check]
 * --check sale con código 1 si intención/citas caen bajo el 100% del conjunto fijo.
 */
import { loadCorpus } from "../lib/isabella/api.ts";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { runIsabellaEval } from "../lib/isabella/eval.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const roundsIndex = args.indexOf("--rounds");
const flags = args.filter((_, index) => roundsIndex < 0 || index !== roundsIndex + 1);
if (flags.some(flag => flag !== "--check" && flag !== "--rounds") || new Set(flags).size !== flags.length ||
    (roundsIndex >= 0 && !/^[0-9]{1,3}$/.test(args[roundsIndex + 1] ?? ""))) {
  console.error("Usage: isabella-ml-eval.mjs [--rounds N] [--check]");
  process.exit(2);
}
const rounds = roundsIndex >= 0 ? Number(args[roundsIndex + 1]) : 5;
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100) {
  console.error("--rounds debe ser un entero entre 1 y 100");
  process.exit(2);
}

const corpus = loadCorpus(root);
if (!corpus || corpus.schemaVersion !== 2) {
  console.error("isabella-ml-eval: invalid or missing version 2 corpus");
  process.exit(2);
}
const report = runIsabellaEval(corpus, { rounds });
console.log(JSON.stringify(report, null, 2));

if (args.includes("--check")) {
  const ok = report.intentAccuracy === 1
    && report.citationTop1HitRate === 1
    && report.citationInSourcesRate === 1
    && report.searchTop1HitRate === 1;
  if (!ok) {
    console.error("isabella-ml-eval: regresión en el conjunto fijo", report.failures);
    process.exit(1);
  }
}
