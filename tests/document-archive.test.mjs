import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  CANONICAL_FEDERATION_CODES,
  DOCUMENT_ARCHIVE_SCHEMA,
  archiveDocumentUrl,
  filterDocuments,
  formatTextSize,
  normalizeSearch,
  searchDocuments,
  validateDocumentArchive,
} from "../lib/archive/document-archive.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const archive = JSON.parse(read("data/archive/documentacion-total-tamv-online.v1.json"));

test("el índice del archivo es coherente y se puede publicar", () => {
  assert.deepEqual(validateDocumentArchive(archive), []);
  assert.equal(archive.schema, DOCUMENT_ARCHIVE_SCHEMA);
  assert.equal(archive.source.repository, "OsoPanda1/documentacion-total-tamv-online");
  assert.match(archive.source.commit, /^[0-9a-f]{40}$/u);
  assert.equal(archive.source.runtimeIntegration, "reference_only");
  assert.equal(archive.documents.length, archive.summary.files);
  assert.ok(archive.documents.length >= 200, "el archivo de origen tiene más de 200 documentos");
});

test("cada categoría mapea sólo a federaciones canónicas y agrupa documentos", () => {
  const codes = new Set(CANONICAL_FEDERATION_CODES);
  const categories = new Set(archive.categories.map((category) => category.id));
  for (const category of archive.categories) {
    assert.ok(category.federationCodes.length > 0, category.id);
    for (const code of category.federationCodes) assert.ok(codes.has(code), `${category.id}: ${code}`);
    assert.ok(category.nameEs && category.nameEn, category.id);
  }
  for (const document of archive.documents) assert.ok(categories.has(document.category), document.id);
  const total = Object.values(archive.summary.byCategory).reduce((sum, value) => sum + value, 0);
  assert.equal(total, archive.documents.length);
});

test("los duplicados detectados conservan un canónico y no se contradicen", () => {
  const byId = new Map(archive.documents.map((document) => [document.id, document]));
  assert.ok(archive.duplicates.length >= 1);
  for (const group of archive.duplicates) {
    const members = group.members.map((id) => byId.get(id));
    assert.ok(members.every(Boolean), group.groupId);
    const canonical = byId.get(group.canonicalId);
    assert.equal(canonical.textChars, Math.max(...members.map((member) => member.textChars)));
    assert.deepEqual(
      group.members.slice().sort(),
      [group.canonicalId, ...group.redundantIds].sort(),
    );
    for (const member of members) assert.equal(member.duplicateGroup, group.groupId);
  }
});

test("la validación falla cerrada ante un índice manipulado", () => {
  const brokenSummary = { ...archive, summary: { ...archive.summary, files: archive.summary.files + 1 } };
  assert.ok(validateDocumentArchive(brokenSummary).some((error) => error.startsWith("summary.files")));

  const duplicatedId = {
    ...archive,
    documents: [archive.documents[0], { ...archive.documents[1], id: archive.documents[0].id }],
  };
  assert.ok(validateDocumentArchive(duplicatedId).some((error) => error.includes("id duplicado")));

  const unknownFederation = {
    ...archive,
    categories: archive.categories.map((category, index) =>
      index === 0 ? { ...category, federationCodes: ["F9"] } : category,
    ),
  };
  assert.ok(validateDocumentArchive(unknownFederation).some((error) => error.includes("federación desconocida")));

  assert.ok(validateDocumentArchive({ ...archive, schema: "otro" }).some((error) => error.startsWith("schema")));
});

test("normalizar la búsqueda ignora acentos, mayúsculas y espacios sobrantes", () => {
  assert.equal(normalizeSearch("  Federación   Soberanía  "), "federacion soberania");
  assert.equal(normalizeSearch(undefined), "");
  assert.equal(normalizeSearch("x".repeat(500)).length, 120);
});

test("la búsqueda y el filtro comparten la misma lógica entre endpoint y navegador", () => {
  const byQuery = searchDocuments(archive, { q: "isabella", limit: 5 });
  assert.equal(byQuery.returned, 5);
  assert.ok(byQuery.matched > 5);
  for (const document of byQuery.documents) {
    assert.match(normalizeSearch(`${document.title} ${document.file} ${document.id}`), /isabella/u);
  }
  assert.deepEqual(
    byQuery.documents,
    filterDocuments(archive.documents, { q: "isabella" }).slice(0, 5),
  );

  const category = archive.categories[0].id;
  const byCategory = searchDocuments(archive, { category, limit: 200 });
  assert.ok(byCategory.matched > 0);
  assert.ok(byCategory.documents.every((document) => document.category === category));

  const canonicalOnly = searchDocuments(archive, { onlyCanonical: true, limit: 200 });
  assert.ok(canonicalOnly.documents.every((document) => document.canonicalCandidate === true));
  assert.ok(canonicalOnly.matched <= archive.summary.canonicalCandidates);

  const unknownCategory = searchDocuments(archive, { category: "no-existe", limit: 200 });
  assert.equal(unknownCategory.query.category, null);
  assert.equal(unknownCategory.matched, archive.documents.length);

  assert.equal(searchDocuments(archive, { q: "federacion", limit: 999 }).returned <= 200, true);
});

test("los enlaces de origen apuntan al archivo codificado en GitHub", () => {
  const url = archiveDocumentUrl(archive.source, "COMPILACION X.docx");
  assert.equal(
    url,
    "https://github.com/OsoPanda1/documentacion-total-tamv-online/blob/main/COMPILACION%20X.docx",
  );
  assert.equal(formatTextSize(0), "0");
  assert.equal(formatTextSize(15291), "15 k");
  assert.equal(formatTextSize(2_992_421), "3.0 M");
});

test("la ruta pública, la página y la navegación existen y el índice no expone secretos", () => {
  assert.ok(existsSync(join(root, "app/api/public/document-archive/route.ts")));
  assert.ok(existsSync(join(root, "app/archivo/page.tsx")));
  assert.match(read("lib/navigation.ts"), /href: "\/archivo"/u);
  assert.match(read("app/api/public/document-archive/route.ts"), /validateDocumentArchive/u);

  const raw = read("data/archive/documentacion-total-tamv-online.v1.json");
  for (const pattern of [/ghp_[A-Za-z0-9]{20,}/u, /github_pat_[A-Za-z0-9_]{20,}/u, /sk-[A-Za-z0-9]{20,}/u]) {
    assert.equal(pattern.test(raw), false, `el índice no debe contener credenciales (${pattern})`);
  }
});
