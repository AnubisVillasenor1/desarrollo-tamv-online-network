#!/usr/bin/env node
/**
 * Auditoría estática HEURÍSTICA (tamv-static-audit) sin dependencias.
 * Escanea texto con reglas regex; NO es un sandbox, no ejecuta código y no
 * prueba ausencia de vulnerabilidades: solo marca patrones peligrosos para
 * revisión humana. Uso: node scripts/check-static-audit.mjs [rutas...]
 * Sin rutas escanea lib/. Salida JSON; exit 1 si hay hallazgos.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const STATIC_AUDIT_RULES = [
  { id: "eval", pattern: /\beval\s*\(/u, detail: "eval() ejecuta texto como código" },
  { id: "function-constructor", pattern: /\bnew\s+Function\s*\(/u, detail: "Function constructor" },
  { id: "constructor-chain", pattern: /constructor\s*\.\s*constructor/u, detail: "cadena constructor.constructor" },
  { id: "dynamic-import", pattern: /\bimport\s*\(/u, detail: "import dinámico" },
  { id: "child-process", pattern: /child_process|\bexecSync\s*\(|\bspawnSync\s*\(/u, detail: "ejecución de procesos" },
  { id: "fs-access", pattern: /from\s+["']node:fs["']|require\(\s*["']fs["']\s*\)/u, detail: "acceso directo a fs" },
  { id: "network", pattern: /\bfetch\s*\(|from\s+["']node:(?:http|https|net)["']/u, detail: "acceso de red" },
  { id: "process-env", pattern: /process\.env/u, detail: "lectura de entorno/secretos" },
  { id: "math-random", pattern: /Math\.random\s*\(/u, detail: "aleatoriedad no criptográfica/no determinista" },
];

function collect(path, out) {
  const stat = statSync(path);
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) collect(join(path, entry), out);
  } else if (/\.(?:ts|tsx|mjs|js)$/u.test(path)) out.push(path);
  return out;
}

export function auditStaticPaths(paths) {
  const files = paths.flatMap((p) => collect(resolve(p), []));
  const findings = [];
  for (const file of files) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const rule of STATIC_AUDIT_RULES) {
        if (rule.pattern.test(line)) {
          findings.push({ file, line: index + 1, rule: rule.id, detail: rule.detail });
        }
      }
    });
  }
  return {
    ok: findings.length === 0,
    heuristic: true,
    disclaimer: "heurística regex, no sandbox ni prueba de seguridad",
    files_scanned: files.length,
    findings,
  };
}

function main() {
  const paths = process.argv.slice(2);
  const result = auditStaticPaths(paths.length > 0 ? paths : ["lib"]);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main();
}
