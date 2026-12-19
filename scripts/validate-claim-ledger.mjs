#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
const statuses = new Set(["proposed","specified","implemented","tested","observed_in_production","independently_evaluated","rejected","needs_review"]);
const reviews = new Set(["unreviewed","in_review","reviewed","independent_review"]);
const verifications = new Set(["unverified","metadata_checked","passage_checked","independently_verified"]);
const relations = new Set(["supports","contradicts","contextualizes","reports"]);
const sourceTypes = new Set(["paper","repository","file","commit","test","deployment","dataset","interview","other"]);
const isoDate = v => typeof v === "string" && !Number.isNaN(Date.parse(v)) && /^\d{4}-\d{2}-\d{2}T/.test(v);
function assert(ok, message) { if (!ok) throw new Error(message); }
export function validateEntry(row, lineNumber = 1) {
 const fail = message => { throw new Error(`line ${lineNumber}: ${message}`); };
 if (!row || typeof row !== "object" || Array.isArray(row)) fail("entry must be an object");
 for (const key of ["schemaVersion","claimId","claim","language","status","sources","contraryEvidence","review","createdAt","updatedAt"]) if (!(key in row)) fail(`missing ${key}`);
 if (row.schemaVersion !== "tamv.claim-ledger.entry.v1") fail("unsupported schemaVersion");
 if (typeof row.claimId !== "string" || !/^claim:[a-z0-9][a-z0-9._:-]{2,180}$/.test(row.claimId)) fail("invalid claimId");
 if (typeof row.claim !== "string" || !row.claim.trim() || row.claim.length > 12000) fail("claim must be non-empty text up to 12000 characters");
 if (typeof row.language !== "string" || row.language.length < 2) fail("language is required");
 if (!statuses.has(row.status)) fail("invalid status");
 if (!Array.isArray(row.sources) || row.sources.length === 0 || !Array.isArray(row.contraryEvidence)) fail("sources must contain at least one item and contraryEvidence must be an array");
 if (!row.review || typeof row.review !== "object" || !reviews.has(row.review.reviewState)) fail("invalid review state");
 if (!isoDate(row.createdAt) || !isoDate(row.updatedAt)) fail("createdAt and updatedAt must be ISO date-time strings");
 if (row.review.reviewedAt !== null && !isoDate(row.review.reviewedAt)) fail("review.reviewedAt must be ISO date-time or null");
 if (typeof row.review.method !== "string" || !row.review.method.trim()) fail("review.method is required");
 const allEvidence = [...row.sources, ...row.contraryEvidence];
 for (const [i,e] of allEvidence.entries()) {
  if (!e || typeof e !== "object") fail(`evidence[${i}] must be an object`);
  for (const k of ["sourceId","sourceType","locator","passage","relationship","verification"]) if (!(k in e)) fail(`evidence[${i}] missing ${k}`);
  if (typeof e.sourceId !== "string" || !e.sourceId.trim()) fail(`evidence[${i}] has empty sourceId`);
  if (!sourceTypes.has(e.sourceType)) fail(`evidence[${i}] has invalid sourceType`);
  if (typeof e.locator !== "string" || !e.locator.trim()) fail(`evidence[${i}] has empty locator`);
  if (typeof e.passage !== "string" || !e.passage.trim()) fail(`evidence[${i}] has empty passage`);
  if (!verifications.has(e.verification)) fail(`evidence[${i}] has invalid verification`);
  if (!relations.has(e.relationship)) fail(`evidence[${i}] has invalid relationship`);
  if (e.sha256 != null && !/^[0-9a-f]{64}$/.test(e.sha256)) fail(`evidence[${i}] has invalid sha256`);
 }
 if (["implemented","tested","observed_in_production","independently_evaluated"].includes(row.status)) {
  if (!row.implementation || typeof row.implementation !== "object") fail(`status ${row.status} requires implementation evidence`);
  if (!Array.isArray(row.implementation.testEvidence)) fail("implementation.testEvidence must be an array");
  if (row.status !== "implemented" && row.implementation.testEvidence.length === 0) fail(`status ${row.status} requires testEvidence`);
  if (["observed_in_production","independently_evaluated"].includes(row.status) && !row.review.reviewedAt) fail(`status ${row.status} requires a review timestamp`);
 }
 if (row.status === "independently_evaluated" && row.review.reviewState !== "independent_review") fail("independently_evaluated requires independent_review state");
 return true;
}
async function main() {
 const input = process.argv[2];
 if (!input || input === "--help") { console.log("Usage: node scripts/validate-claim-ledger.mjs <ledger.jsonl>"); process.exitCode = input ? 0 : 2; return; }
 const raw = await readFile(path.resolve(input), "utf8");
 const lines = raw.split(/\r?\n/).filter(line => line.trim());
 assert(lines.length > 0, "ledger is empty");
 const ids = new Set();
 lines.forEach((line,index) => {
  let row; try { row = JSON.parse(line); } catch { throw new Error(`line ${index+1}: invalid JSON`); }
  validateEntry(row,index+1);
  if (ids.has(row.claimId)) throw new Error(`line ${index+1}: duplicate claimId ${row.claimId}`);
  ids.add(row.claimId);
 });
 console.log(JSON.stringify({status:"valid",entries:lines.length,uniqueClaimIds:ids.size}));
}
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main().catch(error => { console.error("Claim ledger validation failed closed:",error.message); process.exitCode=1; });
