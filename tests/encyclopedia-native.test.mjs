import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import test from "node:test";
import { canonicalChapters, chapterSlugs } from "../lib/encyclopedia/chapter-data.ts";

const root = process.cwd();
const encyclopediaRoot = resolve(root, "docs/encyclopedia");

function readJson(path) {
  return JSON.parse(readFileSync(resolve(root, path), "utf8"));
}

function getMarkdownFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((path) => typeof path === "string" && path.toLowerCase().endsWith(".md"))
    .map((path) => resolve(dir, path));
}

test("encyclopedia registers parse as JSON", () => {
  const files = [
    "docs/encyclopedia/evidence/source-register.json",
    "docs/encyclopedia/evidence/claims-register.json",
    "docs/encyclopedia/evidence/repository-tree-manifest.json",
    "docs/encyclopedia/evidence/citation-corpus-summary.json",
    "docs/encyclopedia/evidence/related-public-repositories.json",
  ];
  for (const file of files) {
    assert.doesNotThrow(() => readJson(file), file + " must be valid JSON");
  }
});

test("source and claim IDs are unique and claim sources resolve", () => {
  const sources = readJson("docs/encyclopedia/evidence/source-register.json");
  const claimsRegister = readJson("docs/encyclopedia/evidence/claims-register.json");
  const ids = [
    ...sources.internalSources.map((item) => item.id),
    ...sources.externalReferences.map((item) => item.id),
  ];
  assert.equal(new Set(ids).size, ids.length, "source IDs must be unique");
  const known = new Set(ids);
  const claimIds = claimsRegister.claims.map((item) => item.id);
  assert.equal(new Set(claimIds).size, claimIds.length, "claim IDs must be unique");
  assert.equal(claimsRegister.claimCount, claimsRegister.claims.length);
  for (const claim of claimsRegister.claims) {
    for (const sourceId of claim.sourceIds) {
      assert.ok(known.has(sourceId), claim.id + " references unknown source " + sourceId);
    }
  }
});

test("repository tree manifest is complete for its stated source tree", () => {
  const manifest = readJson("docs/encyclopedia/evidence/repository-tree-manifest.json");
  assert.equal(manifest.sourceCommit, "d600e3a77b233ac705329af850d347f31dd46fdf");
  assert.equal(manifest.sourceTreeSha, "c73a863073cb340a29f748dd6618e2d3109c06a7");
  assert.equal(manifest.recursiveTreeTruncated, false);
  assert.equal(manifest.fileBlobCount, manifest.files.length);
  assert.equal(new Set(manifest.files.map((item) => item.path)).size, manifest.files.length);
  for (const item of manifest.files) {
    assert.match(item.sha, /^[0-9a-f]{40}$/);
    assert.ok(item.path.length > 0);
  }
});

test("bibliography summary matches the source BibTeX and normalized index", () => {
  const summary = readJson("docs/encyclopedia/evidence/citation-corpus-summary.json");
  const index = readJson("data/governance/digital-sovereignty-bibliography.json");
  const bib = readFileSync(resolve(root, "public/research/soberania-digital/search-papers.bib"), "utf8");
  const entries = [...bib.matchAll(/@\w+\s*\{\s*[^,\s]+/g)];
  assert.equal(summary.recordCount, 364);
  assert.equal(index.records.length, summary.recordCount);
  assert.equal(entries.length, summary.recordCount);
  assert.equal(index.coverage.withDoi, summary.withDOI);
  assert.equal(index.coverage.withoutDoi, summary.withoutDOI);
  assert.equal(index.coverage.withYear, summary.withYear);
});

test("related repository catalogue excludes private records and labels audit status", () => {
  const catalogue = readJson("docs/encyclopedia/evidence/related-public-repositories.json");
  assert.equal(catalogue.privateContentIncluded, false);
  for (const item of catalogue.publicDiscoveryCandidates) {
    assert.notEqual(item.visibility, "private");
    assert.equal(item.auditStatus, "catalogued_not_audited");
  }
  for (const item of catalogue.formalFederationRepositories) {
    assert.ok(item.repository.startsWith("OsoPanda1/"));
  }
});

test("encyclopedia and indexes have no broken relative Markdown targets", () => {
  const markdownFiles = [
    resolve(root, "README.md"),
    resolve(root, "docs/README.md"),
    ...getMarkdownFiles(encyclopediaRoot),
  ];
  const broken = [];
  for (const file of markdownFiles) {
    const source = readFileSync(file, "utf8");
    const regex = /!?\[[^\]]*\]\(([^)]+)\)/g;
    for (const match of source.matchAll(regex)) {
      const raw = match[1].trim();
      if (!raw || raw.startsWith("#") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) || raw.startsWith("//")) continue;
      const targetText = decodeURIComponent(raw.split("#")[0].split("?")[0]);
      if (!targetText) continue;
      const target = resolve(dirname(file), targetText);
      if (!existsSync(target)) {
        broken.push(relative(root, file) + " -> " + raw);
      }
    }
  }
  assert.deepEqual(broken, [], "broken relative Markdown targets: " + broken.join("; "));
});

test("entrypoint links to the native knowledge encyclopedia", () => {
  const rootReadme = readFileSync(resolve(root, "README.md"), "utf8");
  const docsReadme = readFileSync(resolve(root, "docs/README.md"), "utf8");
  assert.match(rootReadme, /docs\/encyclopedia\/README\.md/);
  assert.match(docsReadme, /encyclopedia\/README\.md/);
});


test("deployed reader, library, constellation and sitemap are wired to the canonical registry", () => {
  const route = readFileSync(resolve(root, "app/enciclopedia/[slug]/page.tsx"), "utf8");
  const library = readFileSync(resolve(root, "components/encyclopedia/encyclopedia-library.tsx"), "utf8");
  const constellation = readFileSync(resolve(root, "components/encyclopedia/chapter-constellation.tsx"), "utf8");
  const index = readFileSync(resolve(encyclopediaRoot, "README.md"), "utf8");
  const sitemap = readFileSync(resolve(root, "app/sitemap.ts"), "utf8");
  const registry = readJson("docs/encyclopedia/evidence/chapter-registry.json");

  assert.equal(canonicalChapters.length, 25);
  assert.equal(canonicalChapters.length, registry.canonicalCount);
  assert.deepEqual(
    canonicalChapters.map(({ id, file, title }) => ({ number: id, file, title })),
    registry.canonical.map(({ number, file, title }) => ({ number, file, title })),
  );
  assert.deepEqual(
    chapterSlugs,
    Object.fromEntries(canonicalChapters.map(({ id, slug }) => [id, slug])),
  );
  assert.equal(new Set(canonicalChapters.map(({ slug }) => slug)).size, canonicalChapters.length);
  assert.equal(new Set(canonicalChapters.map(({ file }) => file)).size, canonicalChapters.length);

  assert.match(route, /canonicalChapters as chapters/);
  assert.match(route, /generateStaticParams/);
  assert.match(route, /join\\(process\\.cwd\\(\\), "docs", "encyclopedia", chapter\\.file\\)/);
  assert.doesNotMatch(route, /const chapters: Chapter\\[\\] = \\[/);
  assert.doesNotMatch(route, /dangerouslySetInnerHTML/);

  assert.match(library, /canonicalChapters, chapterSlugs/);
  assert.match(library, /canonicalChapters\\.map/);
  assert.doesNotMatch(library, /export const chapters: Chapter\\[\\] = \\[/);
  assert.match(constellation, /chapters\\.length/);
  assert.match(constellation, /groups\\.length/);
  assert.doesNotMatch(constellation, /21 CHAPTERS|Twenty-one chapters|los 21 capítulos/);

  assert.match(sitemap, /canonicalChapters/);
  assert.match(sitemap, /canonicalChapters\\.map/);
  assert.doesNotMatch(sitemap, /^\\s*"\\/enciclopedia\\/\\d{2}-/m);

  for (const chapter of canonicalChapters) {
    assert.ok(existsSync(resolve(encyclopediaRoot, chapter.file)), "chapter source must exist: " + chapter.file);
    assert.ok(index.includes("(" + chapter.file + ")"), "canonical index must link chapter " + chapter.id);
  }
});
 
test("multi-universe chapter exposes scientific foundations, implementation stages, and epistemic limits", () => {
  const chapter = readFileSync(resolve(encyclopediaRoot, "16-arquitectura-multiuniverso-conocimiento-abierto.md"), "utf8");
  assert.match(chapter, /FAIR/);
  assert.match(chapter, /CARE/);
  assert.match(chapter, /RO-Crate/);
  assert.match(chapter, /validaci[oó]n/);
  assert.match(chapter, /Fase 0/);
  assert.match(chapter, /no constituye evidencia de que todas las capas est[eé]n desplegadas/);
  assert.ok(chapter.includes("https://doi.org/10.1038/sdata.2016.18"));
  assert.ok(chapter.includes("https://doi.org/10.18564/jasss.5258"));
});


test("chapter reader builds a hierarchical table of contents and suggested source citation", () => {
  const route = readFileSync(resolve(root, "app/enciclopedia/[slug]/page.tsx"), "utf8");
  assert.match(route, /extractTableOfContents/);
  assert.match(route, /inCodeFence/);
  assert.match(route, /createHeadingId/);
  assert.match(route, /encyclopedia-reader-toc/);
  assert.match(route, /id={id}/);
  assert.match(route, /encyclopedia-citation-card/);
  assert.match(route, /No DOI is assigned|no tiene DOI asignado/);
});

test("private encyclopedia endpoints fail closed and never return unentitled content", () => {
  const schema = readFileSync(resolve(root, "lib/db/schema.ts"), "utf8");
  const migration = readFileSync(resolve(root, "migrations/0017_encyclopedia_private_content.sql"), "utf8");
  const access = readFileSync(resolve(root, "lib/encyclopedia/private-access.ts"), "utf8");
  const listRoute = readFileSync(resolve(root, "app/api/encyclopedia/private/route.ts"), "utf8");
  const detailRoute = readFileSync(resolve(root, "app/api/encyclopedia/private/[slug]/route.ts"), "utf8");
  const page = readFileSync(resolve(root, "app/enciclopedia/privado/page.tsx"), "utf8");
  assert.match(schema, /encyclopediaPrivateContent = pgTable\("encyclopedia_private_content"/);
  assert.match(migration, /status IN \('draft', 'published', 'withdrawn'\)/);
  assert.match(migration, /access_tier IN \('individual', 'enterprise'\)/);
  assert.match(access, /membershipEntitlementCondition/);
  assert.match(access, /planId, "individual"/);
  assert.match(listRoute, /status: 401/);
  assert.match(listRoute, /status: 403/);
  assert.match(listRoute, /private, no-store/);
  assert.match(detailRoute, /status: 401/);
  assert.match(detailRoute, /status: 403/);
  assert.match(detailRoute, /status, "published"/);
  assert.match(detailRoute, /accessTier, "individual"/);
  assert.match(detailRoute, /private, no-store/);
  assert.match(page, /PrivateEncyclopediaLibrary/);
});


test("private encyclopedia editor requires admin/editor, same-origin writes, licensing and versioned updates", () => {
  const adminRoute = readFileSync(resolve(root, "app/api/encyclopedia/private/admin/route.ts"), "utf8");
  const editorPage = readFileSync(resolve(root, "app/portal/enciclopedia/page.tsx"), "utf8");
  const editorUi = readFileSync(resolve(root, "components/encyclopedia/private-chapter-editor.tsx"), "utf8");
  assert.match(adminRoute, /role !== "admin" && role !== "editor"/);
  assert.match(adminRoute, /isSameOriginRequest\(request\)/);
  assert.match(adminRoute, /inputSchema\.safeParse/);
  assert.match(adminRoute, /TAMV-PRIVATE-CONTENT-DRAFT/);
  assert.match(adminRoute, /rightsConfirmed/);
  const migration = readFileSync(resolve(root, "migrations/0017_encyclopedia_private_content.sql"), "utf8");
  assert.match(migration, /rights_confirmed/);
  assert.match(adminRoute, /version: sql/);
  assert.match(adminRoute, /status === "published"/);
  assert.match(editorPage, /role !== "admin" && role !== "editor"/);
  assert.match(editorPage, /robots: \{ index: false, follow: false \}/);
  assert.match(editorUi, /accessTier: "individual"/);
  assert.match(editorUi, /Save version|Guardar versión/);
  assert.match(editorUi, /rightsConfirmed/);
});

import { buildCatalog, snapshotSchema } from "../lib/encyclopedia/catalog.ts";
import { filterRecords, searchKey } from "../lib/encyclopedia/search.ts";

const snapshot = readJson("data/ecosystem/encyclopedia-snapshot.json");

test("catalog distinguishes pinned sources, documentation and narrow adaptations", () => {
  const { records, citation } = buildCatalog(snapshot);
  assert.deepEqual(buildCatalog(structuredClone(snapshot)).citation, citation);
  assert.equal(records.filter(r => !r.path).length, 148);
  assert.equal(records.filter(r => r.tier === "E0").length, 2);
  assert.equal(records.filter(r => r.status.includes("DOCUMENTED_ONLY")).length, 2);
  const filters = { query: "ISABELLA", status: "TESTED", tier: "E1", license: "MIT" };
  const matches = filterRecords(records, filters);
  assert.equal(matches.length, 3);
  for (const r of matches) {
    assert.ok(existsSync(resolve(root, r.target)));
    assert.ok(r.url.endsWith("/blob/" + r.commit + "/" + r.path));
  }
  assert.deepEqual(filterRecords(records, { ...filters, tier: "E0" }), []);
  assert.equal(searchKey("  MÉTODO "), "metodo");
});

test("catalog rejects duplicate sources, malformed identifiers and unapproved attributions", () => {
  const first = snapshot.adaptations[0];
  for (const patch of [
    { orcid: "0009-0008-5050-1538" }, { doi: "pending" }, { isni: "0000000000000000" },
    { repositories: [...snapshot.repositories, snapshot.repositories[0]] },
    { adaptations: [first, first] }, { adaptations: [{ ...first, target: "lib/http.ts" }] },
    { references: [{ ...snapshot.references[0], path: "../file.ts" }] },
    { adaptations: [{ ...first, sha256: "x" }] },
    { repositories: snapshot.repositories.map(r => r.name === first.name ? { ...r, license: "NOASSERTION" } : r) },
  ]) assert.equal(snapshotSchema.safeParse({ ...snapshot, ...patch }).success, false);
});

test("catalog has labelled filters, a live result count and keyboard focus styles", () => {
  const ui = readFileSync(resolve(root, "components/encyclopedia/evidence-catalog.tsx"), "utf8");
  assert.match(ui, /<label>[^]*?<input type="search"/);
  assert.match(ui, /<label key=\{key\}>[^]*?<select/);
  assert.match(ui, /role="status"/);
  assert.match(readFileSync(resolve(root, "components/encyclopedia/evidence.module.css"), "utf8"), /:focus-visible/);
});
