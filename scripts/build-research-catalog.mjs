#!/usr/bin/env node
/**
 * Research bibliography ingestion and validation.
 *
 * Place the user's original BibTeX at:
 *   docs/research/bibliography/investigacion-integral.bib
 *
 * This script does not overwrite the imported BibTeX. It builds a normalized
 * CSV catalog from the original bibliography and the separately maintained
 * guide supplement. Missing source files are explicit errors, never an
 * inferred successful import.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const bibliographyDir = join(root, "docs/research/bibliography");
export const ORIGINAL_PATH = join(bibliographyDir, "investigacion-integral.bib");
export const SUPPLEMENT_PATH = join(bibliographyDir, "guide-seed-supplement.bib");
export const REGISTER_PATH = join(bibliographyDir, "source-register.csv");
export const ORIGINAL_SHA256 = "7525a146608dc10590a46749f267873f163d481dae21de5651015cbcccd42d79";
const EXPECTED_ORIGINAL_COUNT = 248;
const EXPECTED_SUPPLEMENT_COUNT = 4;
const EXPECTED_KEYS = ["Boi25", "Fet17", "Phi22", "Shi25"];
const FIELDS = [
  "source_key","origin","entry_type","title","authors","year","venue","doi","url",
  "peer_review_status","abstract_reviewed","full_text_reviewed","pdf_status",
  "license_status","metadata_validation_status","notes",
];

function parseBibTeX(source, label) {
  const entries = [];
  const startPattern = /@([A-Za-z][A-Za-z0-9_-]*)\s*([({])\s*([^,\s]+)\s*,/g;
  let match;
  while ((match = startPattern.exec(source)) !== null) {
    const type = match[1].toLowerCase();
    const open = match[2];
    const close = open === "{" ? "}" : ")";
    const key = match[3].trim();
    let cursor = startPattern.lastIndex;
    let depth = 1;
    let quoted = false;
    let escaped = false;
    for (; cursor < source.length && depth > 0; cursor += 1) {
      const ch = source[cursor];
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === '"') { quoted = !quoted; continue; }
      if (quoted) continue;
      if (ch === open) depth += 1;
      else if (ch === close) depth -= 1;
    }
    if (depth !== 0) throw new Error(`Unclosed BibTeX entry ${key} in ${label}.`);
    const body = source.slice(startPattern.lastIndex, cursor - 1);
    entries.push({ type, key, fields: parseFields(body, key), origin: label });
    startPattern.lastIndex = cursor;
  }
  return entries;
}

function parseFields(body, key) {
  const fields = {};
  let index = 0;
  while (index < body.length) {
    while (index < body.length && /[\s,]/u.test(body[index])) index += 1;
    const nameStart = index;
    while (index < body.length && /[A-Za-z0-9_-]/u.test(body[index])) index += 1;
    if (index === nameStart) break;
    const name = body.slice(nameStart, index).toLowerCase();
    while (index < body.length && /\s/u.test(body[index])) index += 1;
    if (body[index] !== "=") throw new Error(`Invalid field assignment in BibTeX entry ${key}.`);
    index += 1;
    while (index < body.length && /\s/u.test(body[index])) index += 1;
    const valueStart = index;
    let braceDepth = 0;
    let quoted = false;
    let escaped = false;
    while (index < body.length) {
      const ch = body[index];
      if (escaped) { escaped = false; index += 1; continue; }
      if (ch === "\\") { escaped = true; index += 1; continue; }
      if (ch === '"') { quoted = !quoted; index += 1; continue; }
      if (!quoted) {
        if (ch === "{") braceDepth += 1;
        else if (ch === "}") braceDepth -= 1;
        else if (ch === "," && braceDepth === 0) break;
      }
      index += 1;
    }
    fields[name] = normalizeValue(body.slice(valueStart, index));
    if (body[index] === ",") index += 1;
  }
  return fields;
}

function normalizeValue(value) {
  return value
    .trim()
    .replace(/^\{([\s\S]*)\}$/u, "$1")
    .replace(/^"([\s\S]*)"$/u, "$1")
    .replace(/\s+/gu, " ");
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\r\n]/u.test(text) ? `"${text.replace(/"/gu, '""')}"` : text;
}

function makeRow(entry) {
  const f = entry.fields;
  const supplemental = entry.origin === "guide_supplement";
  return {
    source_key: entry.key,
    origin: entry.origin,
    entry_type: entry.type,
    title: f.title ?? "",
    authors: f.author ?? "",
    year: f.year ?? "",
    venue: f.journal ?? f.booktitle ?? f.publisher ?? "",
    doi: f.doi ?? "",
    url: f.url ?? f.eprint ? (f.url ?? `https://arxiv.org/abs/${f.eprint}`) : "",
    peer_review_status: "not_assessed",
    abstract_reviewed: "not_assessed",
    full_text_reviewed: "not_assessed",
    pdf_status: "not_recorded",
    license_status: "not_checked",
    metadata_validation_status: supplemental ? "web_metadata_crosschecked" : "not_checked",
    notes: supplemental ? "Supplementary metadata record; metadata cross-check is not a full-text review." : "",
  };
}

export function buildCatalog() {
  if (!existsSync(ORIGINAL_PATH)) {
    throw new Error(`Original bibliography not found: ${ORIGINAL_PATH}. Copy the uploaded investigacion-integral.bib here before building the source register.`);
  }
  if (!existsSync(SUPPLEMENT_PATH)) {
    throw new Error(`Guide supplement not found: ${SUPPLEMENT_PATH}.`);
  }
  const original = readFileSync(ORIGINAL_PATH, "utf8");
  const supplement = readFileSync(SUPPLEMENT_PATH, "utf8");
  const originalHash = createHash("sha256").update(original, "utf8").digest("hex");
  assert.equal(originalHash, ORIGINAL_SHA256, "The original imported BibTeX SHA-256 does not match the uploaded source.");
  const originalEntries = parseBibTeX(original, "uploaded_bibtex");
  const supplementEntries = parseBibTeX(supplement, "guide_supplement");
  assert.equal(originalEntries.length, EXPECTED_ORIGINAL_COUNT, "Unexpected number of original BibTeX records.");
  assert.equal(supplementEntries.length, EXPECTED_SUPPLEMENT_COUNT, "Unexpected number of supplemental BibTeX records.");
  assert.deepEqual([...supplementEntries.map((x) => x.key)].sort(), EXPECTED_KEYS, "Supplement keys do not match the guide's four missing seed sources.");
  const allEntries = [...originalEntries, ...supplementEntries];
  const keys = allEntries.map((x) => x.key);
  assert.equal(new Set(keys).size, keys.length, "Duplicate BibTeX keys or collision between original and supplement.");
  const rows = allEntries.map(makeRow).sort((a, b) => a.source_key.localeCompare(b.source_key));
  const lines = [FIELDS.join(","), ...rows.map((row) => FIELDS.map((field) => csvCell(row[field])).join(","))];
  const csv = lines.join("\n") + "\n";
  return {
    csv,
    summary: {
      originalRecords: originalEntries.length,
      supplementalRecords: supplementEntries.length,
      totalRecords: rows.length,
      originalSha256: originalHash,
      missingOriginalYearKeys: originalEntries.filter((x) => !x.fields.year).map((x) => x.key),
      duplicateTitleGroups: findDuplicateTitles(rows),
      origins: {
        uploaded_bibtex: originalEntries.length,
        guide_supplement: supplementEntries.length,
      },
    },
  };
}

function findDuplicateTitles(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.title.toLocaleLowerCase("en").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), row.source_key]);
  }
  return [...groups.values()].filter((items) => items.length > 1);
}

function main() {
  const check = process.argv.includes("--check");
  const { csv, summary } = buildCatalog();
  if (check) {
    assert.ok(existsSync(REGISTER_PATH), "Source register does not exist. Run pnpm research:catalog:build.");
    const current = readFileSync(REGISTER_PATH, "utf8");
    assert.equal(current, csv, "Source register is stale. Run pnpm research:catalog:build.");
    process.stdout.write(`Bibliography catalog valid: ${summary.originalRecords} original + ${summary.supplementalRecords} supplemental = ${summary.totalRecords} records. SHA-256 ${summary.originalSha256}.\n`);
    return;
  }
  writeFileSync(REGISTER_PATH, csv, "utf8");
  process.stdout.write(`Source register generated: ${REGISTER_PATH}\n${JSON.stringify(summary, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
