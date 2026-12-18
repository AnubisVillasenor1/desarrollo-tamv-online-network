#!/usr/bin/env node
/**
 * Evaluación reproducible del ML local de Isabella (ver lib/isabella/eval.ts).
 * Uso: node --experimental-strip-types scripts/isabella-ml-eval.mjs [--rounds N] [--check]
 * --check sale con código 1 si intención/citas caen bajo el 100% del conjunto fijo.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { runIsabellaEval } from "../lib/isabella/eval.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const roundsIndex = args.indexOf("--rounds");
const rounds = roundsIndex >= 0 ? Number(args[roundsIndex + 1]) : 5;
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100) {
  console.error("--rounds debe ser un entero entre 1 y 100");
  process.exit(2);
}

const corpus = JSON.parse(readFileSync(join(root, "data", "isabella", "corpus.json"), "utf8"));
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
