#!/usr/bin/env node
/**
 * Progreso verificable del repositorio, sin inventar un porcentaje único.
 *
 * Reúne conteos que el propio repositorio puede comprobar: estado declarado de
 * las capacidades de Isabella, superficies implementadas (rutas, migraciones,
 * pruebas, corpus) y los porcentajes del marcador de preparación, que se leen
 * de `docs/production/readiness-scorecard.md` en lugar de recalcularse aquí.
 *
 * Uso:
 *   node scripts/production-progress.mjs [--json]
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { collectRouteInventory } from "./route-inventory.mjs";
import { DOCUMENTED_LEGACY_COLLISIONS } from "./db-migration-contract.mjs";
import { readGateSnapshot, summarizeGateSnapshot } from "./release-gate-status.mjs";

const MIGRATION_PATTERN = /^\d{4}_[a-z0-9_-]+\.sql$/iu;

function countCapabilities(root) {
  const file = join(root, "data", "isabella", "capabilities.json");
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, "utf8"));
  const byStatus = {};
  for (const capability of data.capabilities ?? []) {
    byStatus[capability.status] = (byStatus[capability.status] ?? 0) + 1;
  }
  return { reviewedAt: data.reviewedAt ?? null, total: (data.capabilities ?? []).length, byStatus };
}

function countMigrations(root) {
  const directory = join(root, "migrations");
  if (!existsSync(directory)) return null;
  const names = readdirSync(directory).filter((name) => MIGRATION_PATTERN.test(name));
  return { files: names.length, documentedLegacyCollisions: DOCUMENTED_LEGACY_COLLISIONS.length };
}

function countTests(root) {
  const directory = join(root, "tests");
  if (!existsSync(directory)) return null;
  return readdirSync(directory).filter((name) => name.endsWith(".test.mjs")).length;
}

function corpusDocuments(root) {
  const file = join(root, "data", "isabella", "corpus.json");
  if (!existsSync(file)) return null;
  const corpus = JSON.parse(readFileSync(file, "utf8"));
  return Array.isArray(corpus.documents) ? corpus.documents.length : null;
}

export function parseReadiness(root) {
  const file = join(root, "docs", "production", "readiness-scorecard.md");
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  const read = (label) => {
    const pattern = new RegExp(`\\|\\s*${label}\\s*\\|\\s*(\\d+)\\s*/\\s*100\\s*\\|\\s*(\\d+)\\s*%`, "u");
    const match = text.match(pattern);
    return match ? { points: Number(match[1]), percent: Number(match[2]) } : null;
  };
  return {
    verified: read("Verificado en el repositorio"),
    declared: read("Declarado, sin ejecución comprobable"),
    unknown: read("Desconocido: requiere sistema vivo"),
    absent: read("Ausente"),
  };
}

export function buildProgressReport(root = process.cwd(), options = {}) {
  const inventory = collectRouteInventory(root);
  return {
    schemaVersion: "1.0",
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    note: "Conteos de repositorio. No es un marcador de producción ni una certificación; el porcentaje de preparación se lee del artefacto existente.",
    capabilities: countCapabilities(root),
    surfaces: {
      routeHandlers: inventory.routeFiles,
      httpMethods: inventory.byMethod,
      migrations: countMigrations(root),
      testFiles: countTests(root),
      corpusDocuments: corpusDocuments(root),
    },
    readiness: parseReadiness(root),
    releaseGates: (() => {
      const snapshot = readGateSnapshot(root);
      return snapshot ? {
        observedAt: snapshot.observedAt,
        branch: snapshot.branch,
        assessedCommit: snapshot.assessedCommit,
        assessmentScope: snapshot.assessmentScope,
        ...summarizeGateSnapshot(snapshot),
      } : null;
    })(),
  };
}

function main() {
  const report = buildProgressReport(process.cwd());
  if (process.argv.includes("--json")) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return 0;
  }
  const capabilities = report.capabilities;
  process.stdout.write("production-progress (conteos del repositorio)\n\n");
  if (capabilities) {
    const statuses = Object.entries(capabilities.byStatus)
      .map(([status, count]) => `${status}=${count}`)
      .join(", ");
    process.stdout.write(`Capacidades de Isabella: ${capabilities.total} (${statuses}; revisado ${capabilities.reviewedAt ?? "sin fecha"})\n`);
  }
  const { surfaces } = report;
  process.stdout.write(`Route Handlers: ${surfaces.routeHandlers}\n`);
  process.stdout.write(`Migraciones SQL: ${surfaces.migrations?.files ?? "n/d"} (colisiones legacy documentadas: ${surfaces.migrations?.documentedLegacyCollisions ?? "n/d"})\n`);
  process.stdout.write(`Archivos de prueba: ${surfaces.testFiles ?? "n/d"}\n`);
  process.stdout.write(`Documentos en el corpus: ${surfaces.corpusDocuments ?? "n/d"}\n`);
  if (report.readiness?.verified) {
    process.stdout.write(
      `Preparación declarada: ${report.readiness.verified.percent}% verificado, ${report.readiness.declared?.percent ?? "n/d"}% declarado, ${report.readiness.unknown?.percent ?? "n/d"}% desconocido.\n`,
    );
  }
  if (report.releaseGates) {
    const gates = report.releaseGates;
    process.stdout.write(
      `Puertas críticas del release (${gates.assessedCommit.slice(0, 7)}; ${gates.observedAt}): ${gates.passed}/${gates.total} aprobadas (${gates.percent}%) — ${gates.ready ? "READY" : "BLOCKED"}.\n`,
    );
    process.stdout.write(
      `Desglose de puertas: ${gates.failed} fallidas, ${gates.notRun} sin ejecutar, ${gates.blocked} bloqueadas, ${gates.unknown} desconocidas.\n`,
    );
    process.stdout.write("Este estado corresponde al SHA registrado; no se extrapola automáticamente a commits posteriores.\n");
  }
  process.stdout.write("\nNo es una certificación ni una medición de producción.\n");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main();
}
