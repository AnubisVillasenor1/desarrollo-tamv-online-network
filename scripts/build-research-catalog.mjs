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
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const bibliographyDir = join(root, "docs/research/bibliography");
export const ORIGINAL_PATH = join(bibliographyDir, "investigacion-integral.bib");
export const SUPPLEMENT_PATH = join(bibliographyDir, "guide-seed-supplement.bib");
export const MANIFEST_PATH = join(bibliographyDir, "import-manifest.json");
export const REGISTER_PATH = join(bibliographyDir, "source-register.csv");
export const ORIGINAL_SHA256 = "7525a146608dc10590a46749f267873f163d481dae21de5651015cbcccd42d79";
function readOriginalBibliography() {
  if (existsSync(ORIGINAL_PATH)) return readFileSync(ORIGINAL_PATH, "utf8");

  // The source archive is stored as ordered base64 slices of one gzip stream.
  // Reassemble in memory; never silently substitute the four-entry supplement.
  const archiveDir = join(bibliographyDir, "archive");
  const parts = readdirSync(archiveDir)
    .map((name) => ({ name, match: /^investigacion-integral\.bib\.gz\.part-(\d+)\.b64$/u.exec(name) }))
    .filter((item) => item.match)
    .sort((left, right) => Number(left.match[1]) - Number(right.match[1]));
  if (parts.length === 0) {
    throw new Error(`Original bibliography not found: ${ORIGINAL_PATH}; no ordered source archive parts were found under ${archiveDir}.`);
  }
  const encoded = parts.map(({ name }) => readFileSync(join(archiveDir, name), "utf8").replace(/\s+/gu, "")).join("");
  const compressed = Buffer.from(encoded, "base64");
  return gunzipSync(compressed).toString("utf8");
}

const ARCHIVED_REGISTER_FIELDS = [
  "source_key", "origin", "title", "year", "identifier", "metadata_validation_status",
  "peer_review_status", "full_text_reviewed", "pdf_status", "license_status", "notes",
];

function readArchivedRegisterSnapshot(manifest) {
  const archiveDir = join(bibliographyDir, "archive");
  const parts = readdirSync(archiveDir)
    .map((name) => ({ name, match: /^source-register\.csv\.gz\.part-(\d+)\.b64$/u.exec(name) }))
    .filter((item) => item.match)
    .sort((left, right) => Number(left.match[1]) - Number(right.match[1]));
  if (parts.length === 0) throw new Error("No archived source-register snapshot is available.");
  const encoded = parts.map(({ name }) => readFileSync(join(archiveDir, name), "utf8").replace(/\s+/gu, "")).join("");
  const csv = gunzipSync(Buffer.from(encoded, "base64")).toString("utf8");
  const digest = createHash("sha256").update(csv, "utf8").digest("hex");
  assert.equal(digest, manifest.source_register_archive_sha256, "Archived source-register snapshot SHA-256 mismatch.");
  const rows = csv.split(/\r?\n/u).filter(Boolean);
  assert.equal(rows[0], ARCHIVED_REGISTER_FIELDS.join(","), "Archived source-register snapshot has an unexpected legacy header.");
  assert.equal(rows.length - 1, manifest.expected_total_register_rows, "Archived source-register snapshot has an unexpected row count.");
  return csv;
}

const EXPECTED_ORIGINAL_COUNT = 248;
const EXPECTED_SUPPLEMENT_COUNT = 4;
const EXPECTED_KEYS = ["Boi25", "Fet17", "Phi22", "Shi25"];
const FIELDS = [
  "source_key","origin","entry_type","title","authors","year","venue","doi","url",
  "peer_review_status","abstract_reviewed","full_text_reviewed","pdf_status",
  "license_status","metadata_validation_status","notes",
];

export function parseBibTeX(source, label) {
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
    let braceDepth = 0;
    let quoted = false;
    let escaped = false;
    for (; cursor < source.length && depth > 0; cursor += 1) {
      const ch = source[cursor];
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === '"') { quoted = !quoted; continue; }
      if (quoted) continue;

      // Both delimiters are valid in BibTeX. If the outer entry uses
      // parentheses, ignore ')' while scanning a braced field value.
      if (open === "(") {
        if (ch === "{") { braceDepth += 1; continue; }
        if (ch === "}" && braceDepth > 0) { braceDepth -= 1; continue; }
        if (braceDepth > 0) continue;
      }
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
    url: f.url || (f.eprint ? `https://arxiv.org/abs/${f.eprint}` : ""),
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
  if (!existsSync(SUPPLEMENT_PATH)) {
    throw new Error(`Guide supplement not found: ${SUPPLEMENT_PATH}.`);
  }
  const supplement = readFileSync(SUPPLEMENT_PATH, "utf8");
  let original;
  if (existsSync(ORIGINAL_PATH)) {
    original = readFileSync(ORIGINAL_PATH, "utf8");
  } else {
    try {
      original = readOriginalBibliography();
    } catch (sourceError) {
      // A source-register snapshot is useful for continuity, but it must never
      // be represented as a successful BibTeX re-import. Preserve this state in
      // the summary and require a later source-file repair to restore full verification.
      const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
      const csv = readArchivedRegisterSnapshot(manifest);
      return {
        csv,
        summary: {
          originalRecords: manifest.expected_entries,
          supplementalRecords: manifest.expected_supplement_entries,
          totalRecords: manifest.expected_total_register_rows,
          originalSha256: manifest.sha256,
          mode: "archived_register_snapshot",
          sourceBibTeXVerified: false,
          sourceError: sourceError instanceof Error ? sourceError.message : "source archive failed",
        },
      };
    }
  }
  const originalHash = createHash("sha256").update(original, "utf8").digest("hex");
  assert.equal(originalHash, ORIGINAL_SHA256, "The original imported BibTeX SHA-256 does not match the uploaded source.");
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
  assert.equal(manifest.sha256, ORIGINAL_SHA256, "Manifest source SHA-256 does not match the importer contract.");
  assert.equal(manifest.expected_entries, EXPECTED_ORIGINAL_COUNT, "Manifest entry count does not match the importer contract.");
  assert.equal(manifest.expected_supplement_entries, EXPECTED_SUPPLEMENT_COUNT, "Manifest supplement count does not match the importer contract.");
  assert.equal(manifest.expected_total_register_rows, EXPECTED_ORIGINAL_COUNT + EXPECTED_SUPPLEMENT_COUNT, "Manifest total row count does not match the importer contract.");

  const originalEntries = parseBibTeX(original, "uploaded_bibtex");
  const supplementEntries = parseBibTeX(supplement, "guide_supplement");
  assert.equal(originalEntries.length, EXPECTED_ORIGINAL_COUNT, "Unexpected number of original BibTeX records.");
  assert.equal(supplementEntries.length, EXPECTED_SUPPLEMENT_COUNT, "Unexpected number of supplemental BibTeX records.");
  const observedStructure = summarizeBibTeXStructure(originalEntries);
  validateExpectedStructure(observedStructure, manifest.observed_structure);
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
      observedStructure,
      missingOriginalYearKeys: originalEntries.filter((x) => !x.fields.year).map((x) => x.key),
      duplicateTitleGroups: findDuplicateTitles(rows),
      origins: {
        uploaded_bibtex: originalEntries.length,
        guide_supplement: supplementEntries.length,
      },
    },
  };
}

function normalizeDoi(value) {
  return String(value ?? "")
    .trim()
    .replace(/^(?:https?:\/\/)?(?:dx\.)?doi\.org\//iu, "")
    .replace(/^doi:\s*/iu, "")
    .replace(/[\s.,;]+$/u, "")
    .toLowerCase();
}

function normalizeTitle(value) {
  return String(value ?? "").toLocaleLowerCase("en").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function summarizeBibTeXStructure(entries) {
  const duplicateGroups = (values) => {
    const counts = new Map();
    for (const value of values) {
      if (!value) continue;
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts.entries()].filter(([, count]) => count > 1);
  };

  const duplicateKeys = duplicateGroups(entries.map((entry) => entry.key));
  const duplicateDois = duplicateGroups(entries.map((entry) => normalizeDoi(entry.fields.doi)));
  const titles = new Map();
  for (const entry of entries) {
    const title = normalizeTitle(entry.fields.title);
    if (!title) continue;
    titles.set(title, [...(titles.get(title) ?? []), entry.key]);
  }

  return {
    duplicate_keys: duplicateKeys.length,
    doi_records: entries.filter((entry) => Boolean(normalizeDoi(entry.fields.doi))).length,
    url_only_records: entries.filter((entry) => !normalizeDoi(entry.fields.doi) && Boolean(entry.fields.url || entry.fields.eprint)).length,
    without_doi_or_url: entries.filter((entry) => !normalizeDoi(entry.fields.doi) && !entry.fields.url && !entry.fields.eprint).length,
    duplicate_dois: duplicateDois.length,
    missing_year_keys: entries.filter((entry) => !String(entry.fields.year ?? "").trim()).map((entry) => entry.key).sort(),
    duplicate_title_key_groups: [...titles.values()]
      .filter((keys) => keys.length > 1)
      .map((keys) => keys.sort())
      .sort((a, b) => a.join("\u0000").localeCompare(b.join("\u0000"))),
  };
}

export function validateExpectedStructure(actual, expected) {
  if (!expected || typeof expected !== "object") throw new TypeError("Bibliography structure manifest is missing or invalid.");
  for (const field of ["duplicate_keys", "doi_records", "url_only_records", "without_doi_or_url", "duplicate_dois"]) {
    assert.equal(actual[field], expected[field], "Bibliography structural mismatch: " + field + ".");
  }
  assert.deepEqual(actual.missing_year_keys, [...(expected.missing_year_keys ?? [])].sort(), "Bibliography missing-year keys differ from the manifest.");
  const sortGroups = (groups) => groups.map((keys) => [...keys].sort()).sort((a, b) => a.join("\u0000").localeCompare(b.join("\u0000")));
  assert.deepEqual(sortGroups(actual.duplicate_title_key_groups), sortGroups(expected.duplicate_title_key_groups ?? []), "Bibliography duplicate-title groups differ from the manifest.");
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
    if (summary.mode === "archived_register_snapshot") {
      process.stdout.write(`Archived source-register snapshot valid: ${summary.totalRecords} records; snapshot SHA-256 verified. Original BibTeX integrity remains unverified and must be restored before claiming full bibliography ingestion.\n`);
    } else {
      process.stdout.write(`Bibliography catalog valid: ${summary.originalRecords} original + ${summary.supplementalRecords} supplemental = ${summary.totalRecords} records. SHA-256 ${summary.originalSha256}.\n`);
    }
    return;
  }
  writeFileSync(REGISTER_PATH, csv, "utf8");
  const label = summary.mode === "archived_register_snapshot"
    ? "Source register restored from archived snapshot; original BibTeX remains unverified"
    : "Source register generated";
  process.stdout.write(`${label}: ${REGISTER_PATH}\n${JSON.stringify(summary, null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
