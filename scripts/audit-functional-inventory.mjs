#!/usr/bin/env node
/**
 * Auditoría estructural del inventario funcional TAMV.
 * Uso: pnpm audit:functional [-- --json|--strict]
 * No recalcula el avance global del proyecto.
 */
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const VALID_LEVELS = new Set(["e2e", "tested", "external", "partial", "missing"]);
const GENERIC_EVIDENCE = new Set(["tests/", "docs/", "app/api/", "lib/", "scripts/"]);

function normalizeRef(value) {
  return String(value ?? "").trim().replace(/^["'\x60]|["'\x60]$/u, "").replace(/[.,]$/u, "");
}
function isCommandOrExternalRef(ref) {
  return /^(?:pnpm|npm|npx|node|PR\s+#?\d+|https?:\/\/)/iu.test(ref);
}
function targetExists(root, ref) {
  const clean = normalizeRef(ref);
  if (!clean || isCommandOrExternalRef(clean)) return true;
  const rootPath = resolve(root);
  const withinRoot = (candidate) => {
    const rel = relative(rootPath, resolve(rootPath, candidate));
    return rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel));
  };
  if (clean.includes("*")) {
    const prefix = clean.slice(0, clean.indexOf("*")).replace(/[^/]+$/u, "");
    return Boolean(prefix) && withinRoot(prefix) && existsSync(resolve(rootPath, prefix));
  }
  return withinRoot(clean) && existsSync(resolve(rootPath, clean));
}

export function auditFunctionalInventory({ root = ROOT, registry }) {
  const findings = [];
  const add = (severity, code, message) => findings.push({ severity, code, message });
  const functions = registry?.functions;
  if (registry?.schema !== "tamv-functional-status/v1") add("error", "invalid-schema", "El registro no declara tamv-functional-status/v1.");
  if (!Array.isArray(functions) || functions.length === 0) {
    add("error", "empty-inventory", "El inventario no contiene funciones.");
    return findings;
  }
  const identities = new Set();
  for (const [index, item] of functions.entries()) {
    const label = typeof item?.name === "string" && item.name.trim() ? item.name.trim() : "registro[" + index + "]";
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      add("error", "invalid-record", "Registro " + index + " no es un objeto.");
      continue;
    }
    if (typeof item.area !== "string" || !item.area.trim() ||
        typeof item.name !== "string" || !item.name.trim() ||
        typeof item.evidence !== "string" || !item.evidence.trim()) {
      add("error", "incomplete-record", label + ": requiere área, nombre y evidencia textual.");
    }
    if (!VALID_LEVELS.has(item.level)) add("error", "unknown-level", label + ': nivel desconocido "' + item.level + '".');
    const identity = (String(item.area ?? "") + "\u0000" + String(item.name ?? "")).toLocaleLowerCase("es");
    if (identities.has(identity)) add("error", "duplicate-function", label + ": duplicada dentro del área " + item.area + ".");
    identities.add(identity);

    const refs = String(item.evidence ?? "").split(/[;,]/u).map(normalizeRef).filter(Boolean);
    if (refs.length === 0) add("error", "missing-evidence", label + ": no tiene referencias de evidencia.");
    for (const ref of refs) {
      if (GENERIC_EVIDENCE.has(ref)) add("warning", "generic-evidence", label + ': "' + ref + '" no identifica un archivo o prueba concreto.');
      else if (!targetExists(root, ref)) add("high", "missing-evidence-target", label + ': la referencia "' + ref + '" no existe dentro del repositorio.');
    }
    if (item.level === "e2e" && !/\b(?:pnpm|npm|node)\b|\.test\.|\.spec\./iu.test(String(item.evidence ?? ""))) {
      add("warning", "e2e-without-executable-evidence", label + ": está marcada E2E sin comando o prueba identificable.");
    }
    if (item.level === "missing") add("info", "known-unimplemented", label + ": capacidad declarada como no implementada.");
    if (item.level === "partial") add("info", "known-partial", label + ": capacidad declarada parcial.");
  }
  return findings;
}

function main() {
  const registry = JSON.parse(readFileSync(resolve(ROOT, "data/production/functional-status.json"), "utf8"));
  const findings = auditFunctionalInventory({ root: ROOT, registry });
  const summary = {
    schema: registry.schema,
    reviewedAt: registry.reviewedAt,
    total: registry.functions.length,
    counts: Object.fromEntries([...VALID_LEVELS].map((level) => [level, registry.functions.filter((item) => item.level === level).length])),
    findingCounts: Object.fromEntries(["error", "high", "warning", "info"].map((severity) => [severity, findings.filter((item) => item.severity === severity).length])),
    findings,
    note: "Audita consistencia y referencias. No determina el porcentaje global de TAMV ni demuestra ejecución en producción."
  };
  if (process.argv.includes("--json")) process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
  else {
    process.stdout.write("Auditoría de inventario funcional TAMV — " + summary.reviewedAt + "\n");
    process.stdout.write("Funciones: " + summary.total + "; niveles: " + JSON.stringify(summary.counts) + "\n");
    process.stdout.write("Hallazgos: " + JSON.stringify(summary.findingCounts) + "\n");
    for (const finding of findings) process.stdout.write("[" + finding.severity.toUpperCase() + "] " + finding.code + ": " + finding.message + "\n");
  }
  if (findings.some((item) => item.severity === "error") || (process.argv.includes("--strict") && findings.some((item) => item.severity === "high"))) process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
