#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_MANIFEST = "docs/research/undermind/investigacion-integral/MIGRATION-MANIFEST.json";
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");

export function validateManifest({ root = process.cwd(), manifestPath = DEFAULT_MANIFEST } = {}) {
  const absoluteRoot = path.resolve(root);
  const absoluteManifest = path.resolve(absoluteRoot, manifestPath);
  if (!absoluteManifest.startsWith(absoluteRoot + path.sep)) throw new Error("Manifest path escapes repository root");
  const manifest = JSON.parse(readFileSync(absoluteManifest, "utf8"));
  const errors = [];
  if (manifest.schemaVersion !== "tamv.undermind.integral-migration.v1") errors.push("unsupported schemaVersion");
  if (!manifest.source?.workspaceId || !Array.isArray(manifest.entries) || manifest.entries.length === 0) errors.push("source workspace and non-empty entries are required");
  const destinations = new Set();
  for (const entry of manifest.entries ?? []) {
    const label = entry.repositoryPath || "(missing repositoryPath)";
    if (!entry.repositoryPath || path.isAbsolute(entry.repositoryPath) || entry.repositoryPath.split(/[\\/]/).includes("..")) {
      errors.push(label + ": repositoryPath must be a safe relative path");
      continue;
    }
    if (destinations.has(entry.repositoryPath)) errors.push(label + ": duplicate destination path");
    destinations.add(entry.repositoryPath);
    if (entry.status !== "migrated_curated") errors.push(label + ": migration status must remain migrated_curated");
    if (entry.implementationStatus !== "research_artifact_only") errors.push(label + ": research artifacts cannot imply implementation status");
    if (!/^[a-f0-9]{64}$/.test(entry.sourceContentSha256 || "")) errors.push(label + ": invalid sourceContentSha256");
    const absoluteFile = path.resolve(absoluteRoot, entry.repositoryPath);
    if (!absoluteFile.startsWith(absoluteRoot + path.sep)) {
      errors.push(label + ": file path escapes repository root");
      continue;
    }
    let content;
    try { content = readFileSync(absoluteFile, "utf8"); }
    catch { errors.push(label + ": file does not exist or is unreadable"); continue; }
    if (entry.format === "json-catalog") {
      let catalog;
      try { catalog = JSON.parse(content); }
      catch { errors.push(label + ": JSON catalog is invalid"); continue; }
      if (catalog.source?.workspaceId !== manifest.source.workspaceId) errors.push(label + ": JSON catalog workspace mismatch");
      if (catalog.source?.path !== entry.sourcePath) errors.push(label + ": JSON catalog source path mismatch");
      if (catalog.source?.contentSha256 !== entry.sourceContentSha256) errors.push(label + ": JSON catalog provenance hash does not match manifest");
      const recordsKey = entry.recordsKey || "references";
      const records = catalog[recordsKey];
      if (!Array.isArray(records)) errors.push(label + ": JSON catalog " + recordsKey + "[] is required");
      else {
        if (records.length !== entry.recordCount) errors.push(label + ": JSON catalog record count mismatch");
        if (sha256(JSON.stringify(records, null, 2)) !== entry.sourceContentSha256) errors.push(label + ": JSON catalog record SHA-256 mismatch");
      }
      if (entry.licenseStatus !== "review_required") errors.push(label + ": license status must remain review_required until reviewed");
      continue;
    }
    const headerMatch = content.match(/^<!--[ \t]*\r?\n([\s\S]*?)\r?\n-->\r?\n\r?\n/);
    if (!headerMatch) { errors.push(label + ": missing leading provenance comment"); continue; }
    const header = headerMatch[1];
    const body = content.slice(headerMatch[0].length).trimEnd();
    if (!header.includes("Source: Undermind workspace " + manifest.source.workspaceId)) errors.push(label + ": source workspace mismatch");
    if (!header.includes("Source path: " + entry.sourcePath)) errors.push(label + ": source path mismatch");
    if (!header.includes("Content SHA-256: " + entry.sourceContentSha256)) errors.push(label + ": provenance hash does not match manifest");
    if (sha256(body) !== entry.sourceContentSha256) errors.push(label + ": source body SHA-256 mismatch");
    if (entry.licenseStatus !== "review_required") errors.push(label + ": license status must remain review_required until reviewed");
  }
  if (errors.length) {
    const error = new Error("Undermind migration validation failed:\n- " + errors.join("\n- "));
    error.validationErrors = errors;
    throw error;
  }
  return { valid: true, schemaVersion: manifest.schemaVersion, entriesValidated: manifest.entries.length, inventorySnapshot: manifest.inventorySnapshot };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  try {
    const result = validateManifest();
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } catch (error) {
    process.stderr.write((error?.message || String(error)) + "\n");
    process.exitCode = 1;
  }
}
