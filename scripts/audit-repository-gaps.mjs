#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { LEGACY_SEQUENCE_COLLISIONS } from "./db-migration-contract.mjs";

const ROOT = process.cwd();
const EXCLUDED_DIRS = new Set(["node_modules", ".next", ".git", ".vercel", "coverage", "dist"]);
const RUNTIME_ENV = new Set([
  "NODE_ENV", "CI", "TAMV_TEST_CONFIG_INT", "PORT", "TZ", "VERCEL", "VERCEL_ENV", "VERCEL_URL", "VERCEL_REGION",
  "NEXT_RUNTIME", "NEXT_PHASE", "NEXT_PUBLIC_VERCEL_ENV", "NEXT_PUBLIC_VERCEL_URL",
  "GITHUB_REPOSITORY_OWNER", "GITHUB_SHA", "GITHUB_REF_NAME", "GITHUB_EVENT_PATH", "GITHUB_OUTPUT", "RUNNER_TEMP",
  "VERCEL_GIT_COMMIT_SHA", "VERCEL_GIT_COMMIT_REF", "VERCEL_PROJECT_PRODUCTION_URL",
]);

function walk(directory, found = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) walk(path, found);
    else found.push(path);
  }
  return found;
}

const toPosix = (path) => path.split(sep).join("/");
const rel = (path) => toPosix(relative(ROOT, path));
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");

function appRoute(file) {
  const relativePath = toPosix(relative(resolve(ROOT, "app"), file));
  const route = "/" + relativePath.replace(/(?:\/)?(?:page\.tsx|route\.ts)$/u, "");
  return route === "/" ? "/" : route;
}

function normalizeRoute(path) {
  const clean = path.split("?")[0].split("#")[0];
  if (clean.length > 1 && clean.endsWith("/")) return clean.slice(0, -1);
  return clean;
}

function routeMatches(path, routes) {
  if (routes.has(path)) return true;
  const segments = path.split("/").filter(Boolean);
  for (const route of routes) {
    const routeSegments = route.split("/").filter(Boolean);
    if (routeSegments.length !== segments.length) continue;
    let matches = true;
    for (let index = 0; index < routeSegments.length; index += 1) {
      const part = routeSegments[index];
      if (part.startsWith("[") || part === "[[...slug]]" || part === "[...slug]") continue;
      if (part !== segments[index]) { matches = false; break; }
    }
    if (matches) return true;
  }
  return false;
}

function extractEnvKeys() {
  const keys = new Set();
  for (const file of walk(resolve(ROOT, "app")).concat(walk(resolve(ROOT, "lib")), walk(resolve(ROOT, "scripts")), walk(resolve(ROOT, "components")))) {
    if (![".ts", ".tsx", ".mjs"].includes(extname(file))) continue;
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/process\.env\.([A-Z0-9_]+)/gu)) keys.add(match[1]);
  }
  return keys;
}

function extractExampleEnvKeys() {
  const keys = new Set();
  if (!existsSync(resolve(ROOT, ".env.example"))) return keys;
  for (const line of read(".env.example").split(/\r?\n/u)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=/u);
    if (match) keys.add(match[1]);
  }
  return keys;
}

export function auditRepositoryGaps() {
  const findings = [];
  const add = (severity, code, message) => findings.push({ severity, code, message });
  const allFiles = walk(ROOT);
  const appRoot = `${resolve(ROOT, "app")}${sep}`;
  const appFiles = allFiles.filter((file) => file.startsWith(appRoot));
  const pages = new Set(appFiles.filter((file) => file.endsWith(`${sep}page.tsx`)).map(appRoute));
  const apiRoutes = new Set(appFiles.filter((file) => file.endsWith(`${sep}route.ts`)).map(appRoute));
  const routes = new Set([...pages, ...apiRoutes]);

  const sourceFiles = allFiles.filter((file) => rel(file).startsWith("app/") || rel(file).startsWith("components/")).filter((file) => [".ts", ".tsx"].includes(extname(file)));
  const linkPattern = /(?:href|action)=["'](\/[^"'`{}<>]*)["']/gu;
  for (const file of sourceFiles) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(linkPattern)) {
      const path = normalizeRoute(match[1]);
      if (!path || path === "/" || path.startsWith("/api/") || path.startsWith("//")) continue;
      if (path.includes("[") || path.includes("]")) continue;
      if (existsSync(resolve(ROOT, "public", path.slice(1)))) continue;
      if (!routeMatches(path, routes)) add("high", "broken-internal-link", `${rel(file)} links to missing route ${path}`);
    }
  }

  const sitemap = read("app/sitemap.ts");
  const sitemapPaths = [...sitemap.matchAll(/^\s*"(\/[^"]*)",?$/gmu)].map((match) => normalizeRoute(match[1]));
  const seen = new Set();
  for (const path of sitemapPaths) {
    if (seen.has(path)) add("medium", "duplicate-sitemap-path", `sitemap repeats ${path}`);
    seen.add(path);
    if (!routeMatches(path, pages)) add("high", "sitemap-missing-page", `sitemap lists ${path} but no page exists`);
  }

  // Public assets written by the build pipeline. They are generated per build (with
// local timestamps and no commit SHA), so they are intentionally not tracked in git.
// An entry only counts if its generator still exists and writes that exact path.
const BUILD_GENERATED_PUBLIC_ASSETS = new Map([
  ["/build-evidence.json", { script: "scripts/write-build-evidence.mjs", outputPath: "public/build-evidence.json" }],
]);

const assetPattern = /["'`](\/[^"'`\s]+\.(?:svg|png|jpg|jpeg|webp|gif|ico|json|bib|css|js|mjs|woff2?|mp4|pdf|csv))["'`]/gu;
  for (const file of sourceFiles) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(assetPattern)) {
      const asset = normalizeRoute(match[1]);
      if (asset.startsWith("/api/") || asset.includes("${")) continue;
      if (existsSync(resolve(ROOT, "public", asset.slice(1)))) continue;
      const generator = BUILD_GENERATED_PUBLIC_ASSETS.get(asset);
      if (generator && existsSync(resolve(ROOT, generator.script)) && readFileSync(resolve(ROOT, generator.script), "utf8").includes(generator.outputPath)) {
        add("info", "build-generated-public-asset", `${rel(file)} references ${asset}, written at build time by ${generator.script}; not tracked in git`);
        continue;
      }
      add("high", "missing-public-asset", `${rel(file)} references missing public asset ${asset}`);
    }
  }

  const openapi = read("public/openapi.yaml");
  const toOpenApiPath = (route) => route.replace(/\[([^\]]+)\]/gu, "{$1}");
  const documented = new Set([...openapi.matchAll(/^ {2}(\/[^:]+):$/gmu)].map((match) => toOpenApiPath(match[1])));
  const contractTest = read("tests/public-api-openapi.test.mjs");
  const publicBlock = contractTest.match(/const publicGets = new Set\(\[([\s\S]*?)\]\);/u)?.[1] ?? "";
  const privateBlock = contractTest.match(/const privateGets = new Set\(\[([\s\S]*?)\]\);/u)?.[1] ?? "";
  const quoted = (block) => new Set([...block.matchAll(/"(\/[^"]*)"/gu)].map((match) => match[1]));
  const publicGets = quoted(publicBlock);
  const privateGets = quoted(privateBlock);
  for (const file of allFiles.filter((entry) => entry.endsWith(`${sep}route.ts`))) {
    const source = readFileSync(file, "utf8");
    if (!/export (?:async )?function GET/u.test(source)) continue;
    const route = appRoute(file);
    if (!publicGets.has(route) && !privateGets.has(route)) add("high", "unclassified-get-route", `GET ${route} is not classified in the OpenAPI contract test`);
    if (publicGets.has(route) && !documented.has(toOpenApiPath(route))) add("high", "undocumented-public-route", `GET ${route} is public but missing from public/openapi.yaml`);
  }

  const packageJson = JSON.parse(read("package.json"));
  const scripts = new Set(Object.keys(packageJson.scripts ?? {}));
  const docs = ["README.md", ...walk(resolve(ROOT, "docs")).filter((file) => extname(file) === ".md").map(rel)];
  for (const file of docs) {
    const source = read(file);
    for (const match of source.matchAll(/npm run ([a-z0-9:_-]+)/gu)) {
      if (!scripts.has(match[1])) add("medium", "missing-npm-script", `${file} documents missing script npm run ${match[1]}`);
    }
    for (const match of source.matchAll(/node (scripts\/[A-Za-z0-9._/-]+\.mjs)/gu)) {
      if (!existsSync(resolve(ROOT, match[1]))) add("high", "missing-script-file", `${file} references missing script ${match[1]}`);
    }
  }

  const exampleKeys = extractExampleEnvKeys();
  for (const key of extractEnvKeys()) {
    if (RUNTIME_ENV.has(key) || key.startsWith("NEXT_PUBLIC_")) continue;
    if (!exampleKeys.has(key)) add("medium", "undocumented-env", `process.env.${key} is not documented in .env.example`);
  }

  const staticRoot = resolve(ROOT, "WEBINSTITUCIONAL-TAMVONLINE");
  if (existsSync(staticRoot)) {
    const web = resolve(staticRoot, "web");
    if (!existsSync(resolve(web, "index.html"))) add("medium", "static-site-missing-index", "WEBINSTITUCIONAL-TAMVONLINE/web/index.html is missing");
    if (!existsSync(resolve(web, "en", "index.html"))) add("medium", "static-site-missing-en", "WEBINSTITUCIONAL-TAMVONLINE/web/en/index.html is missing");
    const esPages = existsSync(web) ? readdirSync(web).filter((name) => name.endsWith(".html")).length : 0;
    const enPages = existsSync(resolve(web, "en")) ? readdirSync(resolve(web, "en")).filter((name) => name.endsWith(".html")).length : 0;
    if (esPages !== enPages) add("medium", "static-site-locale-drift", `static site has ${esPages} ES pages and ${enPages} EN pages`);
  }

  const migrations = existsSync(resolve(ROOT, "migrations")) ? readdirSync(resolve(ROOT, "migrations")).filter((name) => name.endsWith(".sql")) : [];
  const sequenceOwners = new Map();
  for (const name of migrations) {
    const match = name.match(/^(\d{4})_[a-z0-9_-]+\.sql$/iu);
    if (!match) {
      add("high", "invalid-migration-filename", `migration filename does not match NNNN_description.sql: ${name}`);
      continue;
    }
    const sequenceLabel = match[1];
    const owners = sequenceOwners.get(sequenceLabel) ?? [];
    owners.push(name);
    sequenceOwners.set(sequenceLabel, owners);
    if (owners.length < 2) continue;
    const allowed = LEGACY_SEQUENCE_COLLISIONS.get(sequenceLabel);
    const isDocumentedLegacyPair = allowed?.size === owners.length && owners.every((owner) => allowed.has(owner));
    if (isDocumentedLegacyPair) {
      add("medium", "documented-legacy-migration-sequence", `migration sequence ${sequenceLabel} is shared by the immutable historical migrations ${owners.join(" and ")}; the ledger contract accepts only this documented pair`);
    } else {
      add("high", "duplicate-migration-sequence", `migration sequence ${sequenceLabel} is used by both ${owners[0]} and ${name}`);
    }
  }
  const sequence = [...sequenceOwners.keys()].map(Number).sort((a, b) => a - b);
  const documentedGaps = new Map([
    [54, {
      resumeAt: 55,
      reason: "the supplied canonical Isabella MLOps migration is numbered 0055; the 0054 historical SQL file is absent from this checkout and must be recovered from the upstream migration ledger rather than fabricated as a no-op file",
    }],
  ]);
  let expectedSequence = 0;
  for (const sequenceNumber of sequence) {
    if (sequenceNumber !== expectedSequence) {
      const documentedGap = documentedGaps.get(expectedSequence);
      if (documentedGap && sequenceNumber === documentedGap.resumeAt) {
        add("medium", "documented-migration-sequence-gap",
          "migration sequence " + String(expectedSequence).padStart(4, "0") + "–" +
          String(sequenceNumber - 1).padStart(4, "0") + " is explicitly documented: " + documentedGap.reason);
      } else {
        add("high", "migration-sequence-gap",
          "migration sequence is missing " + String(expectedSequence).padStart(4, "0") +
          " before " + String(sequenceNumber).padStart(4, "0"));
        break;
      }
    }
    expectedSequence = sequenceNumber + 1;
  }

  const counts = {
    files: allFiles.length,
    pages: pages.size,
    apiRoutes: apiRoutes.size,
    documentedGets: documented.size,
    migrations: migrations.length,
  };
  const summary = findings.reduce((accumulator, finding) => {
    accumulator[finding.severity] = (accumulator[finding.severity] ?? 0) + 1;
    return accumulator;
  }, {});
  return { counts, findings, summary };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { counts, findings, summary } = auditRepositoryGaps();
  const strict = process.argv.includes("--strict");
  console.log(`Repository inventory: ${counts.files} files, ${counts.pages} pages, ${counts.apiRoutes} API routes, ${counts.documentedGets} documented GET paths, ${counts.migrations} migrations.`);
  if (findings.length === 0) {
    console.log("No repository gaps detected.");
  } else {
    for (const finding of findings) console.error(`[${finding.severity}] ${finding.code}: ${finding.message}`);
    console.log(`Gap summary: ${JSON.stringify(summary)}.`);
  }
  if (strict && (summary.high ?? 0) > 0) process.exitCode = 1;
}
