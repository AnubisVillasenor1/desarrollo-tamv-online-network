#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_MANIFEST = "docs/research/undermind/investigacion-integral/SOURCE-ARCHIVE-EXPORT-MANIFEST.json";
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const safeRelative = (value) => typeof value === "string" && value.length > 0 && !path.isAbsolute(value) && !value.split(/[\\/]/).includes("..");

function scanSecrets(value) {
  const text = value.replace(/\[REDACTED_EXAMPLE_[A-Z_]+\]/g, "[R]");
  const checks = [
    /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/i,
    /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{20,})\b/,
    /\bBearer\s+[A-Za-z0-9._~+/-]{24,}={0,2}/i,
    /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^/\s:@]+:[^@\s/]+@/i,
    /\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|password)\b\s*[:=]\s*["'`]?([A-Za-z0-9/+_.=-]{24,})/i,
  ];
  return checks.some((pattern) => pattern.test(text));
}

export function validateSourceArchive({ root = process.cwd(), manifestPath = DEFAULT_MANIFEST } = {}) {
  const absoluteRoot = path.resolve(root);
  const absoluteManifest = path.resolve(absoluteRoot, manifestPath);
  if (!absoluteManifest.startsWith(absoluteRoot + path.sep)) throw new Error("Archive manifest path escapes repository root");
  const manifest = JSON.parse(readFileSync(absoluteManifest, "utf8"));
  const errors = [];
  if (manifest.schemaVersion !== "tamv.undermind.source-archive-export.v1") errors.push("unsupported source archive schemaVersion");
  if (!manifest.source?.workspaceId || !Array.isArray(manifest.entries) || !Array.isArray(manifest.chunks)) errors.push("source, entries[] and chunks[] are required");
  const chunkMap = new Map();
  for (const chunk of manifest.chunks ?? []) {
    if (!safeRelative(chunk.path)) { errors.push("unsafe chunk path: " + chunk.path); continue; }
    const absolute = path.resolve(absoluteRoot, chunk.path);
    if (!absolute.startsWith(absoluteRoot + path.sep)) { errors.push("chunk path escapes repository root: " + chunk.path); continue; }
    let raw;
    try { raw = readFileSync(absolute, "utf8"); } catch { errors.push("chunk missing/unreadable: " + chunk.path); continue; }
    if (sha256(raw) !== chunk.sha256) { errors.push("chunk SHA-256 mismatch: " + chunk.path); continue; }
    let parsed;
    try { parsed = JSON.parse(raw); } catch { errors.push("invalid JSON chunk: " + chunk.path); continue; }
    if (parsed.schemaVersion !== "tamv.undermind.source-archive-chunk.v1") errors.push("unsupported chunk schema: " + chunk.path);
    if (parsed.sourceWorkspaceId !== manifest.source.workspaceId) errors.push("workspace mismatch in chunk: " + chunk.path);
    if (!Array.isArray(parsed.entries)) { errors.push("chunk entries[] missing: " + chunk.path); continue; }
    if (parsed.entries.length !== chunk.entries) errors.push("chunk entry count mismatch: " + chunk.path);
    chunkMap.set(chunk.path, parsed.entries);
  }
  const seen = new Set();
  let redacted = 0;
  for (const entry of manifest.entries ?? []) {
    if (!entry.sourcePath?.startsWith("/investigacion-integral/archivos-tamv-fuente/")) errors.push("source path outside expected archive: " + entry.sourcePath);
    if (seen.has(entry.sourcePath)) errors.push("duplicate source path: " + entry.sourcePath);
    seen.add(entry.sourcePath);
    if (!/^[a-f0-9]{64}$/.test(entry.sourceTextSha256 || "")) errors.push("invalid source text SHA-256: " + entry.sourcePath);
    if (!/^[a-f0-9]{64}$/.test(entry.exportedTextSha256 || "")) errors.push("invalid exported text SHA-256: " + entry.sourcePath);
    if (entry.licenseStatus !== "review_required") errors.push("license status must remain review_required: " + entry.sourcePath);
    if (!safeRelative(entry.chunkPath)) { errors.push("unsafe chunk reference: " + entry.chunkPath); continue; }
    const chunkEntries = chunkMap.get(entry.chunkPath);
    if (!chunkEntries) { errors.push("entry references missing chunk: " + entry.sourcePath); continue; }
    const match = chunkEntries.find((item) => item.sourcePath === entry.sourcePath);
    if (!match) { errors.push("source entry missing from chunk: " + entry.sourcePath); continue; }
    if (match.contentSha256 !== entry.exportedTextSha256) errors.push("exported hash differs between manifest and chunk: " + entry.sourcePath);
    if (sha256(match.content ?? "") !== entry.exportedTextSha256) errors.push("exported text SHA-256 mismatch: " + entry.sourcePath);
    if (Boolean(match.redacted) !== Boolean(entry.redacted)) errors.push("redaction state mismatch: " + entry.sourcePath);
    if (match.licenseStatus !== "review_required") errors.push("chunk license status is not review_required: " + entry.sourcePath);
    if (scanSecrets(match.content ?? "")) errors.push("unresolved credential-like pattern: " + entry.sourcePath);
    if (entry.redacted) redacted++;
  }
  const summary = manifest.summary ?? {};
  if (seen.size !== manifest.entries?.length) errors.push("duplicate or missing source archive entries");
  if (summary.sourceItems !== seen.size) errors.push("summary sourceItems does not match manifest entries");
  if (summary.exportedItems !== seen.size) errors.push("summary exportedItems does not match manifest entries");
  if (summary.unchangedItems + summary.redactedItems !== seen.size) errors.push("unchanged + redacted totals do not match entries");
  if (summary.redactedItems !== redacted) errors.push("redacted count does not match entry-level flags");
  if (summary.chunks !== manifest.chunks?.length || chunkMap.size !== manifest.chunks?.length) errors.push("chunk count mismatch");
  if (errors.length) {
    const error = new Error("Undermind source archive validation failed:\n- " + errors.join("\n- "));
    error.validationErrors = errors;
    throw error;
  }
  return { valid: true, entriesValidated: seen.size, chunksValidated: chunkMap.size, redactedEntries: redacted, unchangedEntries: seen.size - redacted };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.stdout.write(JSON.stringify(validateSourceArchive(), null, 2) + "\n"); }
  catch (error) { process.stderr.write((error?.message || String(error)) + "\n"); process.exitCode = 1; }
}
