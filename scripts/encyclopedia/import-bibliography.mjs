#!/usr/bin/env node
// Import a Zotero-style RIS export into the encyclopedia expansion bibliography.
//
// Usage:
//   node --experimental-strip-types scripts/encyclopedia/import-bibliography.mjs \
//     --ris <export.ris> --rendered <rendered-list.txt> \
//     [--existing data/governance/digital-sovereignty-bibliography.json]
//
// Writes:
//   data/governance/encyclopedia-expansion-bibliography.json   (normalized records)
//   docs/encyclopedia/evidence/bibliography-import-2026-12-05.json (summary, no sensitive values)
//
// Rules are deterministic. Thematic tags are editorial inference from titles and
// keywords only; they are not validated scholarship. Imported records remain
// status "imported-unverified" until record-level metadata is checked.

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, a) => {
  if (v.startsWith("--")) acc.push([v.slice(2), a[i + 1]]);
  return acc;
}, []));

const repoRoot = resolve(new URL("../..", import.meta.url).pathname);
const risPath = args.ris;
const renderedPath = args.rendered;
const existingPath = args.existing ?? resolve(repoRoot, "data/governance/digital-sovereignty-bibliography.json");
if (!risPath) {
  console.error("Missing --ris <file>");
  process.exit(2);
}

// ---------- RIS parsing ----------
function parseRis(text) {
  const records = [];
  let current = null;
  let lastTag = null;
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^([A-Z][A-Z0-9]) {2}- ?(.*)$/);
    if (m) {
      const [, tag, value] = m;
      if (tag === "TY") {
        current = { TY: [], AU: [], KW: [], TI: [], T2: [], DO: [], PY: [], UR: [], AB: [] };
      }
      if (!current) continue;
      if (tag === "ER") {
        records.push(current);
        current = null;
        lastTag = null;
        continue;
      }
      if (!current[tag]) current[tag] = [];
      current[tag].push(value.trim());
      lastTag = tag;
    } else if (current && lastTag && raw.trim()) {
      // continuation line of a wrapped field
      const arr = current[lastTag];
      arr[arr.length - 1] = `${arr[arr.length - 1]} ${raw.trim()}`.trim();
    }
  }
  if (current) records.push(current);
  return records;
}

const first = (r, tag) => (r[tag] && r[tag][0]) || "";

// ---------- normalization ----------
function normDoi(doi) {
  if (!doi) return "";
  return doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/[.,;)\]]+$/, "").toLowerCase();
}
function normTitle(t) {
  return t.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function stableId(parts) {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

// ---------- classification ----------
const SENSITIVE = /recovery[-_ ]?codes?|password|contrase[ñn]a|api[-_ ]?key|secret|token|private[-_ ]?key|credential[-_ ]?dump|2fa|two[- ]factor|\botp\b|backup[-_ ]?codes?/i;
const FILE_OR_MEDIA = new RegExp([
  String.raw`\.(png|jpe?g|gif|webp|mp3|mp4|wav|m4a|mov|avi|pdf|docx?|pptx?|xlsx?|html?|py|sh|md|txt|zip|json|csv)\b`,
  String.raw`watermark|videoframe|tombstone|grabaci[oó]n|audio|banner|tr_iler|gemini_generated|screenshot|captura|cpython|test_|test results|^\d+$|^[0-9a-f]{16,}$|^(readme|api|skills|security|deployment|architecture|roadmap|subidas|mi bloc de notas|oooo|yoyo|yunnn|tpg|tjg|unodos|6228)$`,
].join("|"), "i");
const INTERNAL = /\b(TAMV|ISABELLA|LATAMV|COMPENDIO CIVILIZATORIO|Dossier|Enciclopedia|PRESS ?DECK|Atlas Cognitivo|GENESIS|M[oó]dulo Can[oó]nico|Anexo_CI|Mapa Transformativo|MANUAL DE PRODUCCI|PERFIL PROFESIONAL|Auditor[ií]a interna|xclusive|repo_madre)\b/i;
const OWN_AUTHOR = /Castillo Trejo|Villase[ñn]or/i;

function classify(r) {
  const title = first(r, "TI") || first(r, "T1");
  const authors = r.AU.filter(Boolean);
  const doi = normDoi(first(r, "DO"));
  if (SENSITIVE.test(title) || SENSITIVE.test(first(r, "UR"))) return { cls: "excluded", reason: "sensitive-material" };
  if (!title) return { cls: "excluded", reason: "no-title" };
  if (!doi && FILE_OR_MEDIA.test(title)) return { cls: "excluded", reason: "non-bibliographic-file-or-media" };
  if (authors.length === 0 && !doi) return { cls: "excluded", reason: "no-authors-no-doi" };
  if (OWN_AUTHOR.test(authors.join(" ")) || (!doi && INTERNAL.test(title))) {
    // Own works need a DOI or a recognised project title; other own-author files are personal notes.
    if (doi || INTERNAL.test(title)) return { cls: "project-own", reason: "internal-or-own-work" };
    return { cls: "excluded", reason: "own-personal-file-not-publication" };
  }
  return { cls: "academic", reason: authors.length ? "authored" : "doi-only" };
}

const THEMES = [
  ["digital-sovereignty", /soberan|sovereign|gaia-?x/i],
  ["ai-governance", /governance|gobernanza|regulat|ai act|42001|ethic|[ée]tica/i],
  ["ai-systems", /language model|\bllms?\b|neural|machine learning|agent|transformer|deep learning|foundation model/i],
  ["post-quantum-crypto", /quantum|cryptograph|criptogra|lattice|key-encapsulation|signature standard|post-?quantum/i],
  ["identity-trust", /identity|identidad|credential|\bDIDs?\b|trust|confianza/i],
  ["security-resilience", /security|seguridad|cyber|attack|intrusion|resilien/i],
  ["latam-global-south", /latin|am[eé]rica|latinoam|global south|decolon|colonial|m[eé]xico|brasil|brazil/i],
  ["open-source-licensing", /open[- ]source|software libre|\blicen[cs](e|es|ing|ia|ias)\b|copyleft|free software/i],
  ["open-science-provenance", /\bFAIR\b|provenance|\bPROV\b|open science|ciencia abierta|metadata|reproducib/i],
  ["accessibility", /accessib|accesib|inclusi/i],
];
const themesOf = (text) => THEMES.filter(([, re]) => re.test(text)).map(([k]) => k);

// ---------- build ----------
const risRecords = parseRis(readFileSync(risPath, "utf8"));
const seen = new Map();
const out = [];
const excluded = { sensitive: 0, "non-bibliographic-file-or-media": 0, "no-title": 0, "no-authors-no-doi": 0, "own-personal-file-not-publication": 0 };
const reviewCounts = { duplicatesMerged: 0 };
const typeCounts = {};

for (const r of risRecords) {
  const c = classify(r);
  if (c.cls === "excluded") {
    const key = c.reason === "sensitive-material" ? "sensitive" : c.reason;
    excluded[key] = (excluded[key] ?? 0) + 1;
    continue;
  }
  const title = first(r, "TI") || first(r, "T1");
  const doi = normDoi(first(r, "DO"));
  const year = (first(r, "PY") || first(r, "DA")).match(/\d{4}/)?.[0] ?? "";
  const dedupeKey = doi ? `doi:${doi}` : `title:${normTitle(title)}|${year}`;
  if (seen.has(dedupeKey)) {
    reviewCounts.duplicatesMerged++;
    continue;
  }
  const ty = first(r, "TY");
  typeCounts[ty] = (typeCounts[ty] ?? 0) + 1;
  const rec = {
    id: stableId([dedupeKey]),
    class: c.cls,
    type: ty,
    title,
    authors: r.AU.filter(Boolean),
    year: year ? Number(year) : null,
    venue: first(r, "T2"),
    doi: doi || null,
    url: first(r, "UR") && !SENSITIVE.test(first(r, "UR")) ? first(r, "UR") : null,
    keywords: r.KW.filter(Boolean).slice(0, 12),
    themes: themesOf(`${title} ${r.KW.join(" ")}`),
    status: "imported-unverified",
  };
  seen.set(dedupeKey, rec.id);
  out.push(rec);
}

// Cross-checks against the existing repo corpus and the rendered reference list.
const doiRe = /10\.\d{4,9}\/[^\s"'<>,\]]+/g;
const extractDois = (text) => new Set([...text.matchAll(doiRe)].map((m) => normDoi(m[0])));
const existingDois = extractDois(readFileSync(existingPath, "utf8"));
const renderedDois = renderedPath ? extractDois(readFileSync(renderedPath, "utf8")) : new Set();
const importedDois = new Set(out.map((r) => r.doi).filter(Boolean));
const overlapExisting = [...importedDois].filter((d) => existingDois.has(d)).length;
const renderedOnly = [...renderedDois].filter((d) => !importedDois.has(d));
const newVsExisting = out.filter((r) => r.doi && !existingDois.has(r.doi)).length;

for (const r of out) r.inExistingCorpus = Boolean(r.doi && existingDois.has(r.doi));

const byClass = out.reduce((a, r) => ((a[r.class] = (a[r.class] ?? 0) + 1), a), {});
const byYear = out.reduce((a, r) => {
  const y = r.year ?? "sin-año";
  a[y] = (a[y] ?? 0) + 1;
  return a;
}, {});
const themeCounts = out.reduce((a, r) => {
  for (const t of r.themes) a[t] = (a[t] ?? 0) + 1;
  return a;
}, {});

const recordsPath = resolve(repoRoot, "data/governance/encyclopedia-expansion-bibliography.json");
const summaryPath = resolve(repoRoot, "docs/encyclopedia/evidence/bibliography-import-2026-12-05.json");

writeFileSync(recordsPath, JSON.stringify({
  schemaVersion: "1.0",
  generatedBy: "scripts/encyclopedia/import-bibliography.mjs",
  statusNote: "Imported from a personal reference-manager export. Not validated; not peer reviewed by TAMV. Thematic tags are editorial inference.",
  recordCount: out.length,
  records: out,
}, null, 2) + "\n");

writeFileSync(summaryPath, JSON.stringify({
  schemaVersion: "1.0",
  generatedAt: "2026-12-05",
  sourceKind: "reference-manager RIS export (2153 entries) plus rendered reference list",
  risEntries: risRecords.length,
  importedRecords: out.length,
  byClass,
  excludedByReason: excluded,
  duplicatesMerged: reviewCounts.duplicatesMerged,
  withDoi: out.filter((r) => r.doi).length,
  withoutDoi: out.filter((r) => !r.doi).length,
  typeCounts,
  themeCounts,
  yearCounts: byYear,
  renderedListDoiCount: renderedDois.size,
  importedDoiCount: importedDois.size,
  doiOverlapWithExistingCorpus: overlapExisting,
  newDoiVsExistingCorpus: newVsExisting,
  renderedDoisNotInRis: renderedOnly.length,
  limitations: [
    "Import is a candidate list, not a verified bibliography.",
    "DOI presence does not prove resolution, authorship or quality.",
    "Thematic tags are editorial inference from titles and keywords, not author keywords.",
    "Project-own works are listed separately and must not be cited as independent evidence.",
    "Sensitive entries were excluded and their values are not stored anywhere in the repository.",
  ],
}, null, 2) + "\n");

console.log(JSON.stringify({ importedRecords: out.length, byClass, excluded, duplicatesMerged: reviewCounts.duplicatesMerged, overlapExisting, newVsExisting, renderedDoisNotInRis: renderedOnly.length }, null, 2));
