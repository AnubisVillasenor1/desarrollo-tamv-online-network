/**
 * Ejecuta en orden la colección Postman v2.1 de verificación funcional TAMV
 * (docs/postman/tamv-functional.postman_collection.json).
 *
 *   node scripts/postman-functional.mjs --base-url http://localhost:3000
 *   node scripts/postman-functional.mjs --base-url https://staging.example.com --json --out run.json
 *
 * baseUrl: --base-url > POSTMAN_BASE_URL > variable baseUrl de la colección.
 * isabellaInternalToken: variable de la colección o POSTMAN_ISABELLA_INTERNAL_TOKEN.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_COLLECTION = new URL("../docs/postman/tamv-functional.postman_collection.json", import.meta.url);
const DEFAULT_TIMEOUT_MS = 90_000;

// Estados aceptados por nombre de petición. `limited` marca respuestas no-2xx
// que el contrato admite en un entorno local sin credenciales/servicios.
const EXPECTATIONS = {
  "Health - Liveness": { statuses: [200] },
  "Health - Ready": { statuses: [200, 503], limited: [503] },
  "Observability - Status": { statuses: [200] },
  "Isabella - Status": { statuses: [200] },
  "Isabella - Wiring (v1)": { statuses: [200, 401, 503], limited: [401, 503] },
  "Isabella - Orchestrate (local, no external)": { statuses: [200] },
  "Isabella - Ask (local corpus)": { statuses: [200] },
  "Public - Ask": { statuses: [200] },
  "TOIP - Verify (contract)": { statuses: [200, 400, 413, 415, 422], limited: [400, 413, 415, 422] },
};

function parseArgs(argv) {
  const options = { json: false, verbose: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const [flag, inline] = arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, undefined];
    const value = () => {
      if (inline !== undefined) return inline;
      i += 1;
      if (i >= argv.length) throw new Error(`Falta el valor para ${flag}`);
      return argv[i];
    };
    if (flag === "--base-url") options.baseUrl = value();
    else if (flag === "--collection") options.collection = value();
    else if (flag === "--out") options.out = value();
    else if (flag === "--timeout") options.timeout = Number(value());
    else if (flag === "--json") options.json = true;
    else if (flag === "--verbose") options.verbose = true;
    else if (flag === "--help" || flag === "-h") options.help = true;
    else throw new Error(`Opción desconocida: ${arg}`);
  }
  return options;
}

function normalizeBaseUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`baseUrl inválida: ${raw}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("baseUrl debe usar http o https.");
  if (url.username || url.password) throw new Error("baseUrl no debe incluir credenciales.");
  if (url.search || url.hash) throw new Error("baseUrl no debe incluir query ni fragmento.");
  if (url.pathname !== "/" && url.pathname !== "") throw new Error("baseUrl debe ser un origen sin ruta (esquema, host y puerto).");
  return url.origin;
}

function buildVariables(collection, baseUrl) {
  const variables = {};
  for (const entry of collection.variable ?? []) {
    if (typeof entry?.key === "string") variables[entry.key] = typeof entry.value === "string" ? entry.value : "";
  }
  variables.baseUrl = baseUrl;
  variables.isabellaInternalToken = variables.isabellaInternalToken || process.env.POSTMAN_ISABELLA_INTERNAL_TOKEN || "";
  return variables;
}

function resolveTemplate(value, variables) {
  return value.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
    const name = key.trim();
    if (!(name in variables)) throw new Error(`Variable no definida en la colección: {{${name}}}`);
    return variables[name];
  });
}

function requestHeaders(request, variables) {
  const headers = new Headers();
  for (const header of request.header ?? []) {
    const key = typeof header?.key === "string" ? header.key.trim() : "";
    if (!key) continue;
    headers.set(key, resolveTemplate(String(header.value ?? ""), variables));
  }
  return headers;
}

function parsePreview(text, contentType) {
  if (!text) return "";
  if ((contentType ?? "").toLowerCase().includes("application/json")) {
    try {
      const data = JSON.parse(text);
      const reason =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.code === "string"
            ? data.code
            : typeof data?.status === "string" && data.status !== "ok"
              ? data.status
              : null;
      return { preview: text.slice(0, 300), error: reason };
    } catch {
      return { preview: text.slice(0, 300), error: null };
    }
  }
  return { preview: text.slice(0, 300), error: null };
}

async function runCollection({ collection, baseUrl, timeoutMs }) {
  const variables = buildVariables(collection, baseUrl);
  const startedAt = new Date().toISOString();
  const started = performance.now();
  const results = [];

  for (const item of collection.item ?? []) {
    const request = item?.request;
    if (!request) continue;
    const method = String(request.method ?? "GET").toUpperCase();
    const url = resolveTemplate(String(request.url ?? ""), variables);
    const expectation = EXPECTATIONS[item.name] ?? { statuses: null };
    const entry = { name: item.name, method, url, status: null, outcome: "fail", durationMs: 0, contentType: null, error: null, preview: "" };
    const requestStarted = performance.now();
    try {
      const headers = requestHeaders(request, variables);
      let body;
      if (request.body?.mode === "raw" && typeof request.body.raw === "string") {
        body = resolveTemplate(request.body.raw, variables);
      }
      const response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeoutMs), redirect: "follow" });
      const text = await response.text();
      const parsed = parsePreview(text, response.headers.get("content-type"));
      entry.status = response.status;
      entry.contentType = response.headers.get("content-type");
      entry.preview = parsed.preview;
      entry.error = parsed.error;
      const accepted = expectation.statuses ? expectation.statuses.includes(response.status) : response.status >= 200 && response.status < 400;
      const limited = Boolean(expectation.limited?.includes(response.status));
      entry.outcome = accepted ? (limited ? "warn" : "pass") : "fail";
      if (response.ok) entry.error = null;
    } catch (error) {
      entry.error = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      entry.preview = "";
    }
    entry.durationMs = Math.round(performance.now() - requestStarted);
    results.push(entry);
  }

  const passed = results.filter((item) => item.outcome === "pass" || item.outcome === "warn").length;
  const failed = results.length - passed;
  return {
    schema: "tamv.postman-functional.run.v1",
    baseUrl,
    collection: collection.info?.name ?? "unknown",
    startedAt,
    durationMs: Math.round(performance.now() - started),
    ok: failed === 0,
    summary: { total: results.length, passed, failed },
    requests: results,
  };
}

function renderReport(report, verbose) {
  const lines = [`TAMV functional · baseUrl=${report.baseUrl} · colección=${report.collection}`];
  for (const item of report.requests) {
    const label = item.outcome === "pass" ? "OK  " : item.outcome === "warn" ? "WARN" : "FAIL";
    const status = item.status === null ? "ERR " : String(item.status).padEnd(3);
    const path = (() => {
      try {
        return new URL(item.url).pathname;
      } catch {
        return item.url;
      }
    })();
    lines.push(`${label} ${status} ${String(item.durationMs).padStart(5)}ms  ${item.method.padEnd(4)} ${path.padEnd(34)} ${item.name}${item.error ? ` · ${item.error}` : ""}`);
    if (item.outcome === "fail" || verbose) {
      if (item.preview) lines.push(`     ${item.preview.replace(/\s+/g, " ").slice(0, 260)}`);
    }
  }
  lines.push(`Resumen: ${report.summary.passed}/${report.summary.total} aceptables · ${report.summary.failed} fallidas · ${report.durationMs}ms`);
  return lines.join("\n");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("Usage: node scripts/postman-functional.mjs [--base-url URL] [--collection file] [--timeout ms] [--json] [--out file] [--verbose]");
    return;
  }
  const timeoutMs = options.timeout ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1000) throw new Error("--timeout debe ser un entero en milisegundos (mínimo 1000).");

  const collectionUrl = options.collection ? pathToFileURL(resolvePath(options.collection)) : DEFAULT_COLLECTION;
  const collection = JSON.parse(readFileSync(collectionUrl, "utf8"));
  if (collection.info?.schema && !String(collection.info.schema).includes("v2.1.0")) {
    throw new Error("La colección debe ser Postman Collection v2.1.");
  }
  const rawBaseUrl = options.baseUrl ?? process.env.POSTMAN_BASE_URL ?? collection.variable?.find((entry) => entry?.key === "baseUrl")?.value ?? "http://localhost:3000";
  const baseUrl = normalizeBaseUrl(String(rawBaseUrl));

  const report = await runCollection({ collection, baseUrl, timeoutMs });
  if (options.out) writeFileSync(resolvePath(options.out), `${JSON.stringify(report, null, 2)}\n`);
  if (options.json) console.log(JSON.stringify(report, null, 2));
  else console.log(renderReport(report, options.verbose));
  if (!report.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
