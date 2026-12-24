#!/usr/bin/env node
/**
 * Verifica de forma determinista las 540 mejoras del Manual Maestro:
 * catálogo canónico -> contrato, prueba positiva, negativa, fallo inducido y
 * evidencia encadenada (BookPI). Falla cerrado si el catálogo o la evidencia
 * difieren. No usa red, base de datos ni reloj del sistema.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMaestroCatalog } from "../lib/maestro/catalog.ts";
import { runMaestroVerification } from "../lib/maestro/runtime.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CATALOG_PATH = resolve(ROOT, "config/maestro/controls.v1.json");
const EVIDENCE_PATH = resolve(ROOT, "data/maestro/control-evidence.v1.json");
const FIXED_NOW = "2026-12-23T12:00:00.000Z";
const args = new Set(process.argv.slice(2));

function fail(message) {
  console.error(`[maestro] ${message}`);
  process.exit(1);
}

let catalog;
try {
  catalog = parseMaestroCatalog(JSON.parse(readFileSync(CATALOG_PATH, "utf8")));
} catch (error) {
  fail(`catálogo inválido: ${error instanceof Error ? error.message : "error desconocido"}`);
}

const report = runMaestroVerification(catalog, { now: FIXED_NOW });
const expected = {
  improvements: 540,
  controls: 180,
  domains: 18,
  positivePassed: 540,
  negativeRejected: 540,
  failureInjectionRejected: 540,
  evidenceVerified: 540,
  failures: 0,
  secretLeaks: 0,
};
for (const [key, value] of Object.entries(expected)) {
  if (report.counts[key] !== value) {
    fail(`conteo ${key}=${report.counts[key]} distinto del esperado ${value}`);
  }
}
if (report.failuresList.length > 0) fail(`fallos: ${report.failuresList.join("; ")}`);

if (args.has("--write")) {
  mkdirSync(dirname(EVIDENCE_PATH), { recursive: true });
  writeFileSync(EVIDENCE_PATH, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(`[maestro] evidencia escrita: data/maestro/control-evidence.v1.json (${report.digest})`);
}

const check = () => {
  let committed;
  try {
    committed = JSON.parse(readFileSync(EVIDENCE_PATH, "utf8"));
  } catch {
    fail("evidencia comprometida ausente o ilegible; ejecuta con --write");
  }
  if (committed.digest !== report.digest || committed.counts?.failures !== 0) {
    fail(`evidencia desactualizada: comprometida=${committed.digest} calculada=${report.digest}`);
  }
  if (JSON.stringify(committed) !== JSON.stringify(report)) {
    fail("el informe comprometido difiere del cálculo determinista");
  }
  console.log(
    `[maestro] OK: ${report.counts.improvements} mejoras, ${report.counts.controls} controles, ` +
      `${report.counts.domains} dominios; positivas=${report.counts.positivePassed}, ` +
      `negativas=${report.counts.negativeRejected}, fallos inducidos=${report.counts.failureInjectionRejected}, ` +
      `evidencias=${report.counts.evidenceVerified}, fugas=${report.counts.secretLeaks}; ${report.digest}`,
  );
};

if (args.has("--write")) {
  if (args.has("--check")) check();
} else {
  check();
}
