#!/usr/bin/env node
/**
 * Contrasta `.env.example` con las variables que el código lee de verdad.
 *
 * Objetivo: que ninguna variable usada en runtime quede indocumentada y que la
 * plantilla no acumule claves muertas. No valida valores, no lee `.env` reales y
 * no imprime secretos: sólo nombres de variables.
 *
 * Uso:
 *   node scripts/check-env-example.mjs
 *   node scripts/check-env-example.mjs --strict   # también falla por claves documentadas sin uso
 *   node scripts/check-env-example.mjs --json
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SOURCE_DIRS = ["app", "components", "lib", "scripts"];
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "dist", "build", "coverage", "tests"]);
const TEST_FILE = /\.test\.[^.]+$/u;
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const PLATFORM_KEYS = new Set([
  "NODE_ENV",
  "CI",
  "VERCEL",
  "VERCEL_ENV",
  "VERCEL_URL",
  "VERCEL_REGION",
  "VERCEL_PROJECT_PRODUCTION_URL",
  "VERCEL_GIT_COMMIT_SHA",
  "VERCEL_GIT_COMMIT_REF",
  "NEXT_RUNTIME",
  "PORT",
  "GITHUB_EVENT_PATH",
  "GITHUB_OUTPUT",
  "RUNNER_TEMP",
  "GITHUB_SHA",
  "GITHUB_REF_NAME",
]);

/** Claves documentadas que consume una dependencia, no este árbol de código. */
const LIBRARY_KEYS = new Set([
  "BETTER_AUTH_SECRET",
  // Vercel AI SDK Gateway reads this key internally; the app must not duplicate or log it.
  "AI_GATEWAY_API_KEY",
]);

/**
 * Claves que consume un servicio hermano del monorepo (`services/latido-g`)
 * y que se documentan aquí para que el operador tenga una sola plantilla.
 * No las lee este árbol de Next.js, así que no son "muertas".
 */
const DELEGATED_SERVICE_KEYS = new Set([
  "LATIDO_G_API_KEYS_JSON",
  "LATIDO_G_FEDERATIONS_JSON",
  "LATIDO_G_TIMEUP_PRIVATE_KEY_FILE",
  // Agente de nodos federados (`services/federation-node`) y su overlay
  // `docker-compose.federation.yml`: el agente lee TAMV_FEDERATION_* y
  // TAMV_KNOWLEDGE_EXECUTOR_*; las claves por federación TAMV_F1..F7_* las
  // interpola Compose para montar identidad y clave de cada nodo. Se
  // documentan en la plantilla única del operador, no las lee Next.js.
  "TAMV_FEDERATION_CONTROL_PLANE_URL",
  "TAMV_FEDERATION_POLL_INTERVAL_MS",
  "TAMV_FEDERATION_EXECUTOR_TIMEOUT_MS",
  "TAMV_KNOWLEDGE_EXECUTOR_URL",
  "TAMV_KNOWLEDGE_EXECUTOR_TOKEN",
  "TAMV_ISABELLA_EXECUTOR_MODEL",
  "TAMV_ISABELLA_EXECUTOR_TOKEN",
  "TAMV_F1_NODE_ID",
  "TAMV_F1_NODE_PRIVATE_KEY_FILE",
  "TAMV_F2_NODE_ID",
  "TAMV_F2_NODE_PRIVATE_KEY_FILE",
  "TAMV_F3_NODE_ID",
  "TAMV_F3_NODE_PRIVATE_KEY_FILE",
  "TAMV_F4_NODE_ID",
  "TAMV_F4_NODE_PRIVATE_KEY_FILE",
  "TAMV_F5_NODE_ID",
  "TAMV_F5_NODE_PRIVATE_KEY_FILE",
  "TAMV_F6_NODE_ID",
  "TAMV_F6_NODE_PRIVATE_KEY_FILE",
  "TAMV_F7_NODE_ID",
  "TAMV_F7_NODE_PRIVATE_KEY_FILE",
  // Gateway nativo TAMV (`services/tamv-gateway-fusion`, proceso Python separado).
  // Se documentan en la plantilla unica del operador; no los lee el arbol Next.js.
  "TAMV_CONFIG",
  "TAMV_GATEWAY_PEPPER",
  "TAMV_GATEWAY_GOVERNANCE_SECRET",
  "TAMV_GATEWAY_METRICS_TOKEN",
  "TAMV_GATEWAY_ALLOW_PUBLIC_BIND",
]);

export function parseExampleKeys(text) {
  const keys = [];
  for (const line of text.split(/\r?\n/u)) {
    const match = /^([A-Z][A-Z0-9_]*)=/u.exec(line.trim());
    if (match) keys.push(match[1]);
  }
  return [...new Set(keys)].sort();
}

export function collectFiles(dir) {
  if (!existsSync(dir)) return [];
  const files = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) files.push(...collectFiles(full));
    else if (!TEST_FILE.test(entry) && SOURCE_EXTENSIONS.has(entry.slice(entry.lastIndexOf(".")))) files.push(full);
  }
  return files;
}

export function extractEnvUsage(text) {
  const keys = new Set();
  for (const match of text.matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/gu)) keys.add(match[1]);
  for (const match of text.matchAll(/process\.env\[\s*["'`]([A-Z][A-Z0-9_]*)["'`]\s*\]/gu)) keys.add(match[1]);
  for (const match of text.matchAll(/\benv\.([A-Z][A-Z0-9_]*)/gu)) keys.add(match[1]);
  return [...keys];
}

export function analyze({ exampleText, sources }) {
  const documented = parseExampleKeys(exampleText);
  const seen = new Set();
  const duplicates = new Set();
  for (const line of exampleText.split(/\r?\n/u)) {
    const match = /^([A-Z][A-Z0-9_]*)=/u.exec(line.trim());
    if (!match) continue;
    if (seen.has(match[1])) duplicates.add(match[1]);
    seen.add(match[1]);
  }
  const used = new Set();
  for (const source of sources) for (const key of extractEnvUsage(source.text)) used.add(key);
  for (const key of PLATFORM_KEYS) used.delete(key);
  const documentedSet = new Set(documented);
  return {
    documented,
    used: [...used].sort(),
    undocumented: [...used].filter((key) => !documentedSet.has(key)).sort(),
    unused: documented.filter((key) => !used.has(key) && !LIBRARY_KEYS.has(key) && !DELEGATED_SERVICE_KEYS.has(key)),
    duplicates: [...duplicates].sort(),
  };
}

function main() {
  const args = new Set(process.argv.slice(2));
  const examplePath = join(root, ".env.example");
  if (!existsSync(examplePath)) {
    process.stderr.write("No existe .env.example.\n");
    process.exitCode = 1;
    return;
  }
  const sources = [];
  for (const dir of SOURCE_DIRS) {
    for (const file of collectFiles(join(root, dir))) {
      sources.push({ path: relative(root, file).replace(/\\/gu, "/"), text: readFileSync(file, "utf8") });
    }
  }
  const report = analyze({ exampleText: readFileSync(examplePath, "utf8"), sources });

  if (args.has("--json")) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(`Variables documentadas: ${report.documented.length}\n`);
    process.stdout.write(`Variables leídas en código: ${report.used.length}\n`);
    process.stdout.write(`Sin documentar: ${report.undocumented.length}${report.undocumented.length ? ` → ${report.undocumented.join(", ")}` : ""}\n`);
    process.stdout.write(`Documentadas sin uso: ${report.unused.length}${report.unused.length ? ` → ${report.unused.join(", ")}` : ""}\n`);
    process.stdout.write(`Duplicadas en la plantilla: ${report.duplicates.length}${report.duplicates.length ? ` → ${report.duplicates.join(", ")}` : ""}\n`);
  }

  if (report.duplicates.length > 0) {
    process.stderr.write("Hay variables duplicadas en .env.example; deja una sola entrada por variable.\n");
    process.exitCode = 1;
  } else if (report.undocumented.length > 0) {
    process.stderr.write("Hay variables de entorno usadas sin documentar en .env.example.\n");
    process.exitCode = 1;
  } else if (args.has("--strict") && report.unused.length > 0) {
    process.stderr.write("Hay variables documentadas que ningún archivo lee (modo --strict).\n");
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
