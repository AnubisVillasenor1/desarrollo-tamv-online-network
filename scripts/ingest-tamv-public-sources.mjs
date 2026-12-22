#!/usr/bin/env node
/**
 * Bounded, rights-aware metadata collector for the TAMV public-source registry.
 *
 * Default behavior stores metadata only. It does not archive raw page bodies.
 * Full-text storage requires both --capture-permitted-content and an explicit
 * licenseStatus of owned, explicit-license, or permission-granted, plus a
 * compatible capture mode. Sources are allowlisted by the checked-in registry.
 *
 * Examples:
 *   node scripts/ingest-tamv-public-sources.mjs --dry-run
 *   node scripts/ingest-tamv-public-sources.mjs --source-id tamv-odoo-site
 *   node scripts/ingest-tamv-public-sources.mjs --capture-permitted-content --source-id <id>
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join, sep } from "node:path";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY_PATH = resolve(ROOT, "docs/knowledge-base/source-registry.json");
const OUTPUT_ROOT = resolve(ROOT, "knowledge/snapshots");
const USER_AGENT = "TAMV-KnowledgeBot/1.0 (+https://github.com/OsoPanda1/desarrollo-tamv-online-network)";
const MAX_RESPONSE_BYTES = 1_000_000;
const MAX_ROBOTS_BYTES = 64_000;
const MAX_REDIRECTS = 3;
const REQUEST_DELAY_MS = 1_000;
const REQUEST_TIMEOUT_MS = 12_000;
const FULL_CONTENT_LICENSES = new Set(["owned", "explicit-license", "permission-granted"]);
const FULL_CONTENT_MODES = new Set(["permitted-text-snapshot", "authorized-file-snapshot"]);

const args = new Set(process.argv.slice(2));
const valueArg = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
};
const dryRun = args.has("--dry-run");
const capturePermittedContent = args.has("--capture-permitted-content");
const requestedSourceId = valueArg("--source-id");
const help = args.has("--help") || args.has("-h");

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function safeId(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]{2,100}$/.test(value);
}

function extractHtmlMetadata(buffer) {
  const html = buffer.toString("utf8");
  const decode = (value = "") => value
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
  const title = decode(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const description = decode(
    html.match(/<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i)?.[1]
    ?? html.match(/<meta\b[^>]*content=["']([^"']*)["'][^>]*name=["']description["'][^>]*>/i)?.[1]
    ?? ""
  );
  const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)?.[1]
    ?? html.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i)?.[1]
    ?? null;
  return { title: title.slice(0, 500), description: description.slice(0, 2_000), canonicalUrl: canonical };
}

async function readLimitedBody(response, limit) {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > limit) {
    throw new Error(`response exceeds size limit (${declaredLength} > ${limit} bytes)`);
  }
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel("response byte limit exceeded");
        throw new Error(`response exceeds size limit (${limit} bytes)`);
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

function parseRobots(text, pathname) {
  let active = false;
  let applies = false;
  let crawlDelayMs = REQUEST_DELAY_MS;
  const rules = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#", 1)[0].trim();
    if (!line) continue;
    const separator = line.indexOf(":");
    if (separator < 0) continue;
    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    if (key === "user-agent") {
      active = value === "*" || value.toLowerCase().includes("tamv-knowledgebot");
      if (active) applies = true;
      continue;
    }
    if (!active) continue;
    if (key === "disallow" && value) rules.push({ allow: false, path: value });
    if (key === "allow" && value) rules.push({ allow: true, path: value });
    if (key === "crawl-delay") {
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) crawlDelayMs = Math.max(crawlDelayMs, seconds * 1_000);
    }
  }
  if (!applies) return { allowed: true, delayMs: crawlDelayMs, matchedRule: null };
  const matching = rules
    .filter((rule) => pathname.startsWith(rule.path))
    .sort((a, b) => b.path.length - a.path.length);
  const winner = matching[0];
  return { allowed: winner?.allow ?? true, delayMs: crawlDelayMs, matchedRule: winner ?? null };
}

function validateSourceUrl(source, allowedHosts) {
  const url = new URL(source.url);
  if (url.protocol !== "https:") throw new Error("only HTTPS sources are allowed");
  if (url.username || url.password) throw new Error("embedded URL credentials are forbidden");
  if (url.hostname === "localhost" || url.hostname.endsWith(".local") || /^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname)) {
    throw new Error("literal/local hostnames are forbidden");
  }
  if (!allowedHosts.has(url.hostname.toLowerCase())) throw new Error("source hostname is not in the registry allowlist");
  return url;
}

async function fetchBounded(url, allowedHosts, maxRedirects = MAX_REDIRECTS, maxBytes = MAX_RESPONSE_BYTES) {
  let current = new URL(url);
  const initialHost = current.hostname.toLowerCase();
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (current.protocol !== "https:" || current.hostname.toLowerCase() !== initialHost || !allowedHosts.has(current.hostname.toLowerCase())) {
      throw new Error(`redirect target is outside the source-host HTTPS allowlist: ${current.origin}`);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml,application/xml;q=0.8,text/plain;q=0.7,*/*;q=0.2"
        }
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) throw new Error(`redirect ${response.status} had no Location header`);
        if (hop === maxRedirects) throw new Error("maximum redirect count exceeded");
        await response.body?.cancel();
        current = new URL(location, current);
        continue;
      }
      const body = await readLimitedBody(response, maxBytes);
      return { response, body, finalUrl: current.toString() };
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error("maximum redirect count exceeded");
}
async function checkRobots(sourceUrl, allowedHosts) {
  const origin = new URL(sourceUrl).origin;
  const robotsUrl = new URL("/robots.txt", origin).toString();
  let result;
  try {
    result = await fetchBounded(robotsUrl, allowedHosts, 0, MAX_ROBOTS_BYTES);
  } catch (error) {
    return { allowed: false, delayMs: REQUEST_DELAY_MS, reason: `robots.txt could not be verified: ${error.message}` };
  }
  if (result.response.status === 404 || result.response.status === 410) {
    return { allowed: true, delayMs: REQUEST_DELAY_MS, reason: "robots.txt not found (404/410)" };
  }
  if (result.response.status < 200 || result.response.status >= 300) {
    return { allowed: false, delayMs: REQUEST_DELAY_MS, reason: "robots.txt returned a non-success status" };
  }
  const parsed = parseRobots(result.body.toString("utf8"), new URL(sourceUrl).pathname);
  return { ...parsed, reason: parsed.allowed ? "robots.txt permits this path" : "robots.txt disallows this path" };
}

function fullContentAllowed(source) {
  return FULL_CONTENT_LICENSES.has(source.licenseStatus)
    && (FULL_CONTENT_MODES.has(source.capture) || source.capture.includes("permitted-text") || source.capture.includes("authorized-file"));
}

function printHelp() {
  console.log("TAMV public-source metadata collector");
  console.log("  --dry-run                       list selected sources without network access");
  console.log("  --source-id <id>                process one registered source");
  console.log("  --capture-permitted-content     retain response bytes only if source rights are explicitly cleared");
  console.log("  --help                          show this help");
}

async function main() {
  if (help) return printHelp();
  const registry = JSON.parse(await readFile(REGISTRY_PATH, "utf8"));
  const sources = registry.sources;
  const allowedHosts = new Set(sources.map((source) => {
    try { return new URL(source.url).hostname.toLowerCase(); } catch { return ""; }
  }).filter(Boolean));
  const selected = requestedSourceId
    ? sources.filter((source) => source.id === requestedSourceId)
    : sources;
  if (requestedSourceId && selected.length === 0) {
    throw new Error(`source id not found in registry: ${requestedSourceId}`);
  }
  for (const source of selected) {
    if (!safeId(source.id)) throw new Error(`unsafe source id in registry: ${source.id}`);
    validateSourceUrl(source, allowedHosts);
  }
  if (dryRun) {
    console.log(JSON.stringify({
      mode: "dry-run",
      networkRequests: 0,
      selectedSources: selected.length,
      fullContentCaptureRequested: capturePermittedContent,
      fullContentCaptureEligible: selected.filter(fullContentAllowed).map((source) => source.id),
      sources: selected.map(({ id, name, url, status, licenseStatus, capture }) => ({ id, name, url, status, licenseStatus, capture }))
    }, null, 2));
    return;
  }

  let delayMs = REQUEST_DELAY_MS;
  const summary = { attempted: 0, metadataCaptured: 0, contentSnapshots: 0, blocked: 0, errors: 0, results: [] };
  for (const source of selected) {
    summary.attempted += 1;
    const retrievedAt = new Date().toISOString();
    try {
      const url = validateSourceUrl(source, allowedHosts);
      const robots = await checkRobots(url.toString(), allowedHosts);
      delayMs = Math.max(delayMs, robots.delayMs);
      if (!robots.allowed) {
        summary.blocked += 1;
        summary.results.push({ sourceId: source.id, state: "blocked-by-robots-or-policy", reason: robots.reason, retrievedAt });
        continue;
      }

      await new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs));
      const { response, body, finalUrl } = await fetchBounded(url.toString(), allowedHosts);
      // Los valores del response se normalizan a primitivos acotados antes de persistirlos.
      const declaredContentType = response.headers.get("content-type") ?? "";
      const contentTypeMatch = /^\s*([a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*)/i.exec(declaredContentType);
      const contentType = contentTypeMatch ? contentTypeMatch[1].toLowerCase() : "unknown";
      const httpStatus = Number.parseInt(String(response.status), 10) || 0;
      const responseOk = response.ok === true;
      const isText = /^(?:text\/(?:html|plain|xml)|application\/(?:xhtml\+xml|xml|json))(?:[;\s]|$)/i.test(contentType);
      if (!isText) {
        summary.blocked += 1;
        summary.results.push({ sourceId: source.id, state: "metadata-only-non-text-response", httpStatus: response.status, contentType, retrievedAt });
        continue;
      }
      const extracted = extractHtmlMetadata(body);
      if (extracted.canonicalUrl) {
        try { extracted.canonicalUrl = new URL(extracted.canonicalUrl, finalUrl).toString(); }
        catch { extracted.canonicalUrl = null; }
      }
      const metadata = {
        recordVersion: "1.0.0",
        sourceId: source.id,
        sourceName: source.name,
        canonicalUrl: source.url,
        finalUrl,
        retrievedAt,
        httpStatus,
        contentType,
        bodyBytesObserved: body.byteLength,
        observedResponseHashSha256: sha256(body),
        capturedContentHashSha256: null,
        captureMode: "metadata-only",
        licenseStatus: source.licenseStatus,
        rightsCleared: false,
        robotsDecision: robots.reason,
        ...extracted,
        retentionNote: "Response body was not retained. The observed response hash fingerprints this retrieval only; it is not a hash of a stored snapshot."
      };

      const mayRetain = capturePermittedContent && fullContentAllowed(source) && responseOk;
      if (mayRetain) {
        metadata.captureMode = "permitted-text-snapshot";
        metadata.rightsCleared = true;
        metadata.capturedContentHashSha256 = sha256(body);
        metadata.retentionNote = "Response body retained under the explicitly recorded source license/permission state.";
      }

      const day = retrievedAt.slice(0, 10);
      const captureStamp = retrievedAt.replace(/[:.]/g, "-");
      const outputDir = join(OUTPUT_ROOT, source.id, day, captureStamp);
      const outputRootPrefix = OUTPUT_ROOT.endsWith(sep) ? OUTPUT_ROOT : OUTPUT_ROOT + sep;
      if (outputDir !== OUTPUT_ROOT && !outputDir.startsWith(outputRootPrefix)) {
        throw new Error("OUTPUT_PATH_OUTSIDE_ALLOWED_ROOT");
      }
      await mkdir(outputDir, { recursive: true });
      await writeFile(join(outputDir, "metadata.json"), JSON.stringify(metadata, null, 2) + "\n", { flag: "wx" });
      if (mayRetain) {
        const extension = /application\/json/i.test(contentType) ? "json"
          : /xml/i.test(contentType) ? "xml"
          : /text\/plain/i.test(contentType) ? "txt" : "html";
        const contentPath = join(outputDir, `content.${extension}`);
        if (!contentPath.startsWith(outputRootPrefix)) {
          throw new Error("OUTPUT_PATH_OUTSIDE_ALLOWED_ROOT");
        }
        await writeFile(contentPath, body, { flag: "wx" });
        summary.contentSnapshots += 1;
      }
      summary.metadataCaptured += 1;
      summary.results.push({ sourceId: source.id, state: mayRetain ? "permitted-content-captured" : "metadata-captured", httpStatus: response.status, contentType, retrievedAt, outputDir: outputDir.replace(ROOT + "/", "") });
    } catch (error) {
      summary.errors += 1;
      summary.results.push({ sourceId: source.id, state: "error", reason: error.message, retrievedAt });
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, delayMs));
  }
  console.log(JSON.stringify(summary, null, 2));
  if (summary.errors > 0 || summary.blocked > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`TAMV knowledge ingestion failed: ${error.message}`);
  process.exitCode = 1;
});
