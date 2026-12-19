#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const sha256 = value => createHash("sha256").update(value).digest("hex");
function fail(message) { throw new Error(message); }

export function validateResearchCorpus(raw, report = null) {
  if (typeof raw !== "string" || !raw.trim()) fail("research corpus is empty");
  const lines = raw.split(/\r?\n/u).filter(line => line.trim());
  const seen = new Set();
  let trainingEligible = 0;
  const rows = lines.map((line, index) => {
    let row;
    try { row = JSON.parse(line); } catch { fail("line " + (index + 1) + ": invalid JSON"); }
    if (!row || typeof row !== "object" || Array.isArray(row)) fail("line " + (index + 1) + ": expected object");
    if (row.schemaVersion !== "tamv.isabella.research-chunk.v1") fail("line " + (index + 1) + ": unsupported schemaVersion");
    if (typeof row.id !== "string" || !/^[0-9a-f]{64}$/u.test(row.id)) fail("line " + (index + 1) + ": invalid id");
    if (seen.has(row.id)) fail("line " + (index + 1) + ": duplicate id");
    seen.add(row.id);
    if (typeof row.content !== "string" || !row.content.trim()) fail("line " + (index + 1) + ": empty content");
    if (row.contentSha256 !== sha256(row.content)) fail("line " + (index + 1) + ": content SHA-256 mismatch");
    if (!row.source || typeof row.source !== "object" || !row.metadata || typeof row.metadata !== "object") fail("line " + (index + 1) + ": missing source or metadata");
    if (!row.provenance || typeof row.provenance.bundleSha256 !== "string" || !/^[0-9a-f]{64}$/u.test(row.provenance.bundleSha256)) fail("line " + (index + 1) + ": invalid bundle provenance digest");
    if (!row.retrieval || row.retrieval.eligible !== true) fail("line " + (index + 1) + ": retrieval must be explicitly eligible");
    if (!row.training || row.training.eligible !== false) fail("line " + (index + 1) + ": training must remain disabled until separate approval");
    if (row.training.eligible) trainingEligible++;
    return row;
  });
  if (report) {
    if (report.schemaVersion !== "tamv.undermind.sync-report.v1") fail("unsupported sync report schema");
    if (report.retrievalChunks !== rows.length) fail("sync report chunk count does not match corpus");
    if (report.trainingEligibleChunks !== trainingEligible) fail("sync report training count does not match corpus");
    if (report.trainingEligibleChunks !== 0) fail("training-eligible chunks are forbidden in this ingestion path");
  }
  return { status: "valid", chunks: rows.length, uniqueIds: seen.size, trainingEligible, corpusSha256: sha256(raw) };
}

async function main() {
  const corpusPath = path.resolve(process.argv[2] || "data/isabella/research-corpus.jsonl");
  const reportPath = path.resolve(process.argv[3] || "data/research/undermind/sync-report.json");
  const raw = await readFile(corpusPath, "utf8");
  let report = null;
  try { report = JSON.parse(await readFile(reportPath, "utf8")); }
  catch (error) { if (process.argv[3]) throw error; }
  console.log(JSON.stringify(validateResearchCorpus(raw, report), null, 2));
}
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main().catch(error => { console.error("Research corpus validation failed closed:", error.message); process.exitCode = 1; });
