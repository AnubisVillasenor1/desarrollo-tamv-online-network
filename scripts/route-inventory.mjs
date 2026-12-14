#!/usr/bin/env node
/**
 * Inventario determinista de Route Handlers de Next.js.
 *
 * Recorre `app/**\/route.ts|route.js`, deriva la ruta pública (sin grupos,
 * dinámicos como `:param`) y extrae los métodos HTTP exportados. Compara con
 * las rutas declaradas en `docs/api/*.yaml` cuando el archivo existe.
 *
 * No ejecuta la aplicación ni llama a la red. Uso:
 *   node scripts/route-inventory.mjs [--json]
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const HTTP_METHOD_PATTERN = /export\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
const ROUTE_FILE_PATTERN = /^route\.(?:ts|js|mts|mjs)$/u;
const toPosix = (value) => value.split(sep).join("/");

export function routePathFromFile(file) {
  const normalized = toPosix(file);
  const appIndex = normalized.lastIndexOf("/app/");
  const fromApp = appIndex >= 0 ? normalized.slice(appIndex + 5) : normalized.replace(/^app\//u, "");
  const segments = fromApp.split("/").slice(0, -1);
  const publicSegments = segments
    .filter((segment) => !/^\(.*\)$/u.test(segment))
    .map((segment) => {
      if (/^\[\[\.\.\..+\]\]$/u.test(segment)) return `:${segment.slice(5, -2)}*?`;
      if (/^\[\.\.\..+\]$/u.test(segment)) return `:${segment.slice(4, -1)}*`;
      if (/^\[.+\]$/u.test(segment)) return `:${segment.slice(1, -1)}`;
      return segment;
    });
  return `/${publicSegments.join("/")}`.replace(/\/$/u, "") || "/";
}

export function extractMethods(source) {
  const methods = new Set();
  for (const match of source.matchAll(HTTP_METHOD_PATTERN)) methods.add(match[1]);
  return [...methods].sort();
}

function walkRoutes(directory, files) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walkRoutes(path, files);
    else if (entry.isFile() && ROUTE_FILE_PATTERN.test(entry.name)) files.push(path);
  }
  return files;
}

export function collectRouteInventory(root = process.cwd()) {
  const appDirectory = join(root, "app");
  if (!existsSync(appDirectory)) throw new Error("No existe el directorio app/");
  const routes = walkRoutes(appDirectory, [])
    .map((file) => {
      const source = readFileSync(file, "utf8");
      return {
        file: toPosix(relative(root, file)),
        path: routePathFromFile(toPosix(relative(root, file))),
        methods: extractMethods(source),
      };
    })
    .sort((left, right) => left.path.localeCompare(right.path, "en") || left.file.localeCompare(right.file, "en"));

  const byMethod = {};
  for (const route of routes) {
    for (const method of route.methods) byMethod[method] = (byMethod[method] ?? 0) + 1;
  }
  return { routes, byMethod, routeFiles: routes.length };
}

export function collectDocumentedPaths(root = process.cwd()) {
  const apiDirectory = join(root, "docs", "api");
  if (!existsSync(apiDirectory)) return [];
  const paths = new Set();
  for (const name of readdirSync(apiDirectory)) {
    if (!/\.ya?ml$/iu.test(name)) continue;
    const source = readFileSync(join(apiDirectory, name), "utf8");
    for (const match of source.matchAll(/^ {2}(\/[^:]*):\s*$/gmu)) {
      const declared = match[1].replace(/\/$/u, "");
      paths.add(declared || "/");
    }
  }
  return [...paths].sort((left, right) => left.localeCompare(right, "en"));
}

export function buildRouteReport(root = process.cwd(), options = {}) {
  const inventory = collectRouteInventory(root);
  const documented = collectDocumentedPaths(root);
  const documentedSet = new Set(documented);
  return {
    schemaVersion: "1.0",
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    routeFiles: inventory.routeFiles,
    methods: inventory.byMethod,
    documentedPaths: documented.length,
    routes: inventory.routes,
    undocumentedRoutes: inventory.routes.filter((route) => !documentedSet.has(route.path)).map((route) => route.path),
    documentedWithoutRoute: documented.filter((path) => !inventory.routes.some((route) => route.path === path)),
  };
}

function main() {
  const json = process.argv.includes("--json");
  const report = buildRouteReport(process.cwd());
  if (json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return 0;
  }
  for (const route of report.routes) {
    process.stdout.write(`${(route.methods.join(",") || "—").padEnd(12)} ${route.path}  ${route.file}\n`);
  }
  process.stdout.write(
    `\nroute-inventory: ${report.routeFiles} Route Handlers, ${report.documentedPaths} rutas documentadas en docs/api/*.yaml.\n`,
  );
  process.stdout.write("No ejecuta la aplicación ni llama a la red.\n");
  return report.routeFiles > 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main();
}
