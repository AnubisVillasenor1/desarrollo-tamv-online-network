#!/usr/bin/env node
/**
 * Validate the provenance-preserving research bibliography package.
 *
 * The imported BibTeX and generated CSV are stored as gzip archives so that
 * their original bytes and field values remain intact in Git. This script
 * validates their decompressed content and can materialize working copies.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const root = fileURLToPath(new URL("..", import.meta.url));
const bibliographyDir = join(root, "docs/research/bibliography");
const archiveDir = join(bibliographyDir, "archive");
const originalArchivePrefix = join(archiveDir, "investigacion-integral.bib.gz");
const registerArchivePrefix = join(archiveDir, "source-register.csv.gz");
const ORIGINAL_PARTS = 6;
const REGISTER_PARTS = 3;
const supplementPath = join(bibliographyDir, "guide-seed-supplement.bib");
const ORIGINAL_SHA256 = "7525a146608dc10590a46749f267873f163d481dae21de5651015cbcccd42d79";
const EXPECTED_ORIGINAL = 248;
const EXPECTED_SUPPLEMENT = 4;
const EXPECTED_REGISTER = 252;
const EXPECTED_SUPPLEMENT_KEYS = ["Boi25", "Fet17", "Phi22", "Shi25"];

function readGzipParts(prefix, partCount, label) {
  let base64 = "";
  for (let index = 1; index <= partCount; index += 1) {
    const partNumber = String(index).padStart(2, "0");
    const path = `${prefix}.part-${partNumber}.b64`;
    assert.ok(existsSync(path), `Missing research catalog archive part: ${label} (${partNumber})`);
    const part = readFileSync(path, "utf8").trim();
    assert.ok(part.length > 0 && /^[A-Za-z0-9+/]+={0,2}$/u.test(part), `Invalid base64 archive part: ${label} (${partNumber})`);
    base64 += part;
  }

  assert.equal(base64.length % 4, 0, `Base64 archive length is not aligned: ${label}`);
  const compressed = Buffer.from(base64, "base64");
  assert.equal(compressed.toString("base64"), base64, `Non-canonical base64 archive: ${label}`);
  try {
    return gunzipSync(compressed);
  } catch {
    throw new Error(`Invalid or incomplete gzip archive: ${label}`);
  }
}

function extractBibKeys(bibtex) {
  const keys = [];
  const pattern = /^\s*@([A-Za-z][A-Za-z0-9_-]*)\s*[{(]\s*([^,\s]+)\s*,/gmu;
  for (const match of bibtex.matchAll(pattern)) keys.push({ type: match[1].toLowerCase(), key: match[2] });
  return keys;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/u, ""));
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  assert.equal(quoted, false, "Unclosed quoted field in source register CSV.");
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/u, ""));
    rows.push(row);
  }
  assert.ok(rows.length > 0, "Source register CSV is empty.");
  const [header, ...data] = rows;
  return data.map((values, index) => {
    assert.equal(values.length, header.length, `CSV row ${index + 2} has ${values.length} fields; expected ${header.length}.`);
    return Object.fromEntries(header.map((name, i) => [name, values[i]]));
  });
}

export function validateResearchCatalog() {
  const originalBuffer = readGzipParts(originalArchivePrefix, ORIGINAL_PARTS, "investigacion-integral.bib.gz");
  const registerBuffer = readGzipParts(registerArchivePrefix, REGISTER_PARTS, "source-register.csv.gz");
  const originalBib = originalBuffer.toString("utf8");
  const registerCsv = registerBuffer.toString("utf8");
  const supplementBib = readFileSync(supplementPath, "utf8");

  assert.equal(
    createHash("sha256").update(originalBuffer).digest("hex"),
    ORIGINAL_SHA256,
    "The uploaded original BibTeX bytes have changed.",
  );

  const originalEntries = extractBibKeys(originalBib);
  const supplementEntries = extractBibKeys(supplementBib);
  const originalKeys = originalEntries.map((entry) => entry.key);
  const supplementKeys = supplementEntries.map((entry) => entry.key);
  const duplicateOriginalKeys = originalKeys.filter((key, index) => originalKeys.indexOf(key) !== index);
  const duplicateSupplementKeys = supplementKeys.filter((key, index) => supplementKeys.indexOf(key) !== index);

  assert.equal(originalEntries.length, EXPECTED_ORIGINAL, "Unexpected number of entries in the original imported BibTeX.");
  assert.equal(supplementEntries.length, EXPECTED_SUPPLEMENT, "Unexpected number of supplemental BibTeX entries.");
  assert.deepEqual(duplicateOriginalKeys, [], "Original BibTeX contains duplicate keys.");
  assert.deepEqual(duplicateSupplementKeys, [], "Supplemental BibTeX contains duplicate keys.");
  assert.deepEqual([...supplementKeys].sort(), EXPECTED_SUPPLEMENT_KEYS, "Supplement keys do not match the declared guide supplement.");

  const allKeys = [...originalKeys, ...supplementKeys];
  assert.equal(new Set(allKeys).size, allKeys.length, "An imported key collides with a supplemental key.");

  const register = parseCsv(registerCsv);
  assert.equal(register.length, EXPECTED_REGISTER, "Unexpected source register row count.");
  const registerKeys = register.map((entry) => entry.source_key);
  assert.equal(new Set(registerKeys).size, registerKeys.length, "Source register contains duplicate source keys.");
  assert.deepEqual([...registerKeys].sort(), [...allKeys].sort(), "Source register keys do not match the two BibTeX files.");

  const origins = register.reduce((counts, entry) => {
    counts[entry.origin] = (counts[entry.origin] ?? 0) + 1;
    return counts;
  }, {});
  assert.deepEqual(origins, { uploaded_bibtex: EXPECTED_ORIGINAL, guide_supplement: EXPECTED_SUPPLEMENT });

  const requiredFields = ["source_key", "origin", "title", "year", "identifier", "metadata_validation_status"];
  for (const entry of register) {
    for (const field of requiredFields) {
      assert.ok(typeof entry[field] === "string" && entry[field].trim().length > 0, `Source register entry ${entry.source_key} is missing ${field}.`);
    }
  }

  return {
    originalEntries: originalEntries.length,
    supplementalEntries: supplementEntries.length,
    sourceRegisterRows: register.length,
    originalSha256: ORIGINAL_SHA256,
    originalKeysUnique: true,
    registerKeysMatch: true,
    origins,
  };
}

function extractWorkingCopies() {
  const original = readGzipParts(originalArchivePrefix, ORIGINAL_PARTS, "investigacion-integral.bib.gz");
  const register = readGzipParts(registerArchivePrefix, REGISTER_PARTS, "source-register.csv.gz");
  mkdirSync(bibliographyDir, { recursive: true });
  const originalPath = join(bibliographyDir, "investigacion-integral.bib");
  const registerPath = join(bibliographyDir, "source-register.csv");
  writeFileSync(originalPath, original);
  writeFileSync(registerPath, register);
  process.stdout.write(`Extracted working copies:\n- ${originalPath}\n- ${registerPath}\n`);
}

function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--extract")) {
    extractWorkingCopies();
    return;
  }
  const result = validateResearchCatalog();
  process.stdout.write(
    `Research catalog valid: ${result.originalEntries} original BibTeX records + ${result.supplementalEntries} supplemental records = ${result.sourceRegisterRows} registered sources. Original SHA-256 ${result.originalSha256}.\n`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
