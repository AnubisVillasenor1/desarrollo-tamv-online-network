#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

const root = process.cwd();
const archiveDir = join(root, "docs/research/bibliography/archive");
function inspect(prefix, pattern) {
  const parts = readdirSync(archiveDir)
    .map((name) => ({ name, match: pattern.exec(name) }))
    .filter((item) => item.match)
    .sort((a, b) => Number(a.match[1]) - Number(b.match[1]));
  if (!parts.length) return { prefix, ok: false, error: "no archive parts" };
  try {
    const encoded = parts.map(({ name }) => readFileSync(join(archiveDir, name), "utf8").replace(/\s+/gu, "")).join("");
    const decoded = gunzipSync(Buffer.from(encoded, "base64"));
    const text = decoded.toString("utf8");
    return {
      prefix,
      ok: true,
      parts: parts.length,
      bytes: decoded.length,
      sha256: createHash("sha256").update(decoded).digest("hex"),
      records: prefix.endsWith(".bib") ? [...text.matchAll(/@[A-Za-z][A-Za-z0-9_-]*\s*[({]\s*[^,\s]+\s*,/gu)].length : text.split(/\r?\n/u).filter(Boolean).length - 1,
      header: prefix.endsWith(".csv.gz") ? text.split(/\r?\n/u)[0] : undefined,
    };
  } catch (error) {
    return { prefix, ok: false, parts: parts.length, error: error instanceof Error ? error.message : "decode failed" };
  }
}
console.log(JSON.stringify([
  inspect("investigacion-integral.bib.gz", /^investigacion-integral\.bib\.gz\.part-(\d+)\.b64$/u),
  inspect("source-register.csv.gz", /^source-register\.csv\.gz\.part-(\d+)\.b64$/u),
], null, 2));
