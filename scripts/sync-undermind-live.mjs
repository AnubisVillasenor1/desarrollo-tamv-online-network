#!/usr/bin/env node
/**
 * Fetches a canonical Undermind export bundle and produces a provenance-aware
 * research corpus for Isabella. The remote endpoint must explicitly implement
 * the TAMV bundle contract; this script does not assume an undocumented API.
 *
 * Required environment:
 *   UNDERMIND_SYNC_URL   HTTPS endpoint returning tamv.undermind.bundle.v1 JSON
 *   UNDERMIND_SYNC_TOKEN bearer token for that export endpoint
 *
 * Optional:
 *   UNDERMIND_SYNC_MAX_BYTES (default 25 MiB)
 *   UNDERMIND_SYNC_TIMEOUT_MS (default 60000)
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VERSION = "tamv.undermind.bundle.v1";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function requiredEnv(name, configuredValue) {
  const value = (configuredValue ?? process.env[name])?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
function validateUrl(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error("UNDERMIND_SYNC_URL must use HTTPS");
  if (url.username || url.password || url.hash) throw new Error("Sync URL must not contain credentials or a fragment");
  if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) throw new Error("Loopback sync endpoints are forbidden");
  return url;
}
function validateBundle(bundle) {
  if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) throw new Error("Response must be a JSON object");
  if (bundle.schemaVersion !== VERSION) throw new Error(`Expected schemaVersion ${VERSION}`);
  if (!Array.isArray(bundle.records)) throw new Error("Response must contain records[]");
  if (bundle.records.length > 100_000) throw new Error("Bundle exceeds the 100,000-record safety limit");
  for (let i = 0; i < bundle.records.length; i++) {
    const row = bundle.records[i];
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`records[${i}] must be an object`);
    if (!["workspace", "folder", "file", "deep_search", "reference", "pdf", "note", "report", "other"].includes(row.kind)) throw new Error(`records[${i}].kind is invalid`);
    if (row.content != null && typeof row.content !== "string") throw new Error(`records[${i}].content must be text or null`);
    if (typeof row.content === "string" && row.content.length > 5_000_000) throw new Error(`records[${i}].content exceeds the per-record limit`);
  }
  return bundle;
}
function chunks(text, maxChars = 12_000) {
  const paras = text.split(/\n\s*\n/);
  const result = [];
  let current = "";
  for (const para of paras) {
    if (para.length > maxChars) {
      if (current) { result.push(current); current = ""; }
      for (let i = 0; i < para.length; i += maxChars) result.push(para.slice(i, i + maxChars));
      continue;
    }
    if (current && current.length + para.length + 2 > maxChars) { result.push(current); current = para; }
    else current = current ? current + "\n\n" + para : para;
  }
  if (current) result.push(current);
  return result;
}
async function main() {
  const endpoint = validateUrl(requiredEnv("UNDERMIND_SYNC_URL", process.env.UNDERMIND_SYNC_URL));
  const token = requiredEnv("UNDERMIND_SYNC_TOKEN", process.env.UNDERMIND_SYNC_TOKEN);
  const maxBytes = Number(process.env.UNDERMIND_SYNC_MAX_BYTES || 25 * 1024 * 1024);
  const timeoutMs = Number(process.env.UNDERMIND_SYNC_TIMEOUT_MS || 60_000);
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1024 || maxBytes > 100 * 1024 * 1024) throw new Error("Invalid UNDERMIND_SYNC_MAX_BYTES");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120_000) throw new Error("Invalid UNDERMIND_SYNC_TIMEOUT_MS");

  const response = await fetch(endpoint, {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { authorization: `Bearer ${token}`, accept: "application/json", "user-agent": "TAMV-Undermind-Bridge/1.0" }
  });
  if (!response.ok) throw new Error(`Undermind export endpoint returned HTTP ${response.status}`);
  const type = response.headers.get("content-type") || "";
  if (!type.toLowerCase().includes("application/json")) throw new Error("Export endpoint must return application/json");
  const declaredLength = Number(response.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) throw new Error("Bundle exceeds configured size limit");
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > maxBytes) throw new Error("Bundle exceeds configured size limit");
  const raw = bytes.toString("utf8");
  const bundle = validateBundle(JSON.parse(raw));
  if (!bundle.records.length) throw new Error("Refusing to replace the current corpus with an empty export");

  const stamp = new Date().toISOString();
  const inbox = path.join(ROOT, "data", "research", "undermind", "inbox");
  const inboxRoot = inbox + path.sep;
  await mkdir(inbox, { recursive: true });
  const bundlePath = path.join(inbox, "latest.json");
  if (!bundlePath.startsWith(inboxRoot)) {
    throw new Error("OUTPUT_PATH_OUTSIDE_ALLOWED_ROOT");
  }
  // El importador canónico recibe el bundle validado por stdin y persiste él mismo la
  // instantánea `inbox/latest.json`; este script no escribe bytes de red y reconstruye
  // el informe a partir de los artefactos ya verificados en disco.
  const validatedBundleJson = JSON.stringify(bundle, null, 2) + "\n";
  const importer = spawnSync(process.execPath, [
    path.join(ROOT, "scripts/import-undermind-knowledge.mjs"),
    "--stdin",
    "--inbox", inbox,
    "--out", path.join(ROOT, "data/research/undermind/imported")
  ], { cwd: ROOT, input: validatedBundleJson, encoding: "utf8", timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 });
  if (importer.status !== 0) throw new Error(`Canonical importer failed: ${(importer.stderr || importer.stdout || "unknown error").trim()}`);

  const snapshot = await readFile(bundlePath, "utf8");
  const persisted = JSON.parse(snapshot);
  const snapshotSha256 = sha256(snapshot);
  const imported = await readFile(path.join(ROOT, "data/research/undermind/imported/records.jsonl"), "utf8");
  const rows = imported.split("\n").filter(Boolean).map((line) => JSON.parse(line));
  const researchChunks = [];
  for (const row of rows) {
    if (typeof row.content !== "string" || !row.content.trim()) continue;
    for (const [chunkIndex, content] of chunks(row.content).entries()) {
      researchChunks.push({
        schemaVersion: "tamv.isabella.research-chunk.v1",
        id: sha256(`${row.source.sourceId || row.payloadSha256}\0${chunkIndex}\0${content}`),
        source: row.source,
        metadata: row.metadata,
        chunkIndex,
        chunkCount: chunks(row.content).length,
        content,
        contentSha256: sha256(content),
        provenance: {
          bundleSha256: snapshotSha256,
          sourcePayloadSha256: row.payloadSha256,
          importedAt: stamp,
          sourceVerification: "not_independently_verified",
          licenseVerification: "not_independently_verified"
        },
        retrieval: { eligible: true, evidenceStatus: row.metadata.status || "imported_unverified" },
        training: {
          eligible: false,
          reason: "Training use requires separate rights, privacy, quality and human approval review."
        }
      });
    }
  }
  const output = path.join(ROOT, "data", "isabella", "research-corpus.jsonl");
  const outputTemp = output + ".tmp";
  const allowedRoot = path.join(ROOT, "data", "isabella") + path.sep;
  if (!output.startsWith(allowedRoot)) throw new Error("OUTPUT_PATH_OUTSIDE_ALLOWED_ROOT");
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(outputTemp, researchChunks.map((row) => JSON.stringify(row)).join("\n") + "\n", "utf8");
  await rename(outputTemp, output);

  const report = {
    schemaVersion: "tamv.undermind.sync-report.v1",
    generatedAt: stamp,
    sourceEndpointHost: endpoint.host,
    bundleSha256: snapshotSha256,
    recordsReceived: persisted.records.length,
    normalizedRecords: rows.length,
    retrievalChunks: researchChunks.length,
    trainingEligibleChunks: researchChunks.filter((row) => row.training.eligible).length,
    importedManifest: "data/research/undermind/imported/manifest.json",
    retrievalCorpus: "data/isabella/research-corpus.jsonl",
    status: "sync_completed_integrity_checked_source_unverified"
  };
  const reportPath = path.join(ROOT, "data", "research", "undermind", "sync-report.json");
  const reportRoot = path.join(ROOT, "data", "research", "undermind") + path.sep;
  if (!reportPath.startsWith(reportRoot)) throw new Error("OUTPUT_PATH_OUTSIDE_ALLOWED_ROOT");
  await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(report, null, 2));
}
main().catch((error) => {
  console.error("Undermind live sync failed closed:", error?.message || String(error));
  process.exitCode = 1;
});
