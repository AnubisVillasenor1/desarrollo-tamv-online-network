#!/usr/bin/env node
/**
 * tamv-static-audit CLI — inspect code with the TypeScript AST without running it.
 *
 * Usage:
 *   node --experimental-strip-types scripts/tamv-static-audit.mjs <path...>
 *   node --experimental-strip-types scripts/tamv-static-audit.mjs lib/isabella --json
 *
 * A directory is walked recursively; node_modules, .next, .git, dist and
 * coverage are skipped. Exit code is 1 when any file is REJECT or unreadable.
 * The inspected code is parsed only: it is never imported, evaluated or written.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

import { auditCodeWithAST } from "../lib/isabella/static-audit.ts";

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const EXCLUDED_DIRS = new Set(["node_modules", ".next", ".git", ".vercel", "dist", "coverage", ".turbo"]);
const DEFAULT_MAX_BYTES = 1024 * 1024;

function parseArgs(argv) {
  const options = { paths: [], json: false, maxBytes: DEFAULT_MAX_BYTES, quiet: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--quiet") options.quiet = true;
    else if (arg === "--max-bytes") options.maxBytes = Number(argv[++index]);
    else if (arg.startsWith("--")) throw new Error(`Opción desconocida: ${arg}`);
    else options.paths.push(arg);
  }
  if (!Number.isFinite(options.maxBytes) || options.maxBytes < 1) throw new Error("--max-bytes debe ser un entero positivo");
  return options;
}

function collectFiles(path, files) {
  const stat = statSync(path);
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.isDirectory() && EXCLUDED_DIRS.has(entry.name)) continue;
      collectFiles(join(path, entry.name), files);
    }
    return files;
  }
  if (SOURCE_EXTENSIONS.has(extname(path).toLowerCase())) files.push(path);
  return files;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.paths.length === 0) {
    process.stderr.write("Uso: tamv-static-audit <archivo|carpeta> [--json] [--max-bytes N]\n");
    return 2;
  }

  const files = [];
  for (const target of options.paths) {
    const absolute = resolve(target);
    if (!existsSync(absolute)) {
      process.stderr.write(`No existe: ${target}\n`);
      return 2;
    }
    collectFiles(absolute, files);
  }

  const reports = [];
  let rejected = 0;
  let unreadable = 0;
  for (const file of files) {
    const label = relative(process.cwd(), file);
    try {
      const buffer = readFileSync(file);
      if (buffer.byteLength > options.maxBytes) {
        unreadable += 1;
        reports.push({ fileName: label, verdict: "SKIPPED", reason: `supera --max-bytes (${buffer.byteLength} B)`, violations: [] });
        continue;
      }
      const report = auditCodeWithAST(buffer.toString("utf8"), label);
      reports.push(report);
      if (report.verdict === "REJECT") rejected += 1;
    } catch (error) {
      unreadable += 1;
      reports.push({ fileName: label, verdict: "ERROR", reason: error instanceof Error ? error.message : String(error), violations: [] });
    }
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ skill: "tamv-static-audit", files: reports.length, rejected, unreadable, reports }, null, 2)}\n`);
  } else {
    for (const report of reports) {
      if (report.verdict === "PASS") continue;
      process.stdout.write(`${report.verdict} ${report.fileName}${report.reason ? ` — ${report.reason}` : ""}\n`);
      for (const violation of report.violations ?? []) {
        process.stdout.write(`  ${violation.ruleId} ${violation.line}:${violation.column} ${violation.message}\n`);
      }
    }
    if (!options.quiet) {
      const passed = reports.length - rejected - unreadable;
      process.stdout.write(`\ntamv-static-audit: ${reports.length} archivo(s), ${passed} PASS, ${rejected} REJECT, ${unreadable} no analizado(s).\n`);
      process.stdout.write("Auditoría estática: no ejecuta el código y no prueba seguridad en tiempo de ejecución.\n");
    }
  }

  return rejected === 0 && unreadable === 0 ? 0 : 1;
}

process.exitCode = main();
