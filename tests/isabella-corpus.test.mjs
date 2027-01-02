import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

import { buildCorpus, splitDocumentSections } from "../scripts/build-isabella-corpus.mjs";
import { searchCorpus } from "../lib/isabella/orion.ts";

test("el corpus contiene fuentes canónicas, manifiesto íntegro y secciones con hashes reproducibles", () => {
  const corpus = buildCorpus();
  assert.ok(corpus.documents.length >= 200, `Se esperaban al menos 200 secciones y se encontraron ${corpus.documents.length}`);
  assert.ok(corpus.sourceManifest.length >= 80);
  assert.ok(corpus.documents.reduce((total, document) => total + document.text.length, 0) >= 1_300_000);
  assert.equal(new Set(corpus.sourceManifest.map((source) => source.path)).size, corpus.sourceManifest.length);
  assert.equal(new Set(corpus.documents.map((document) => document.id)).size, corpus.documents.length);
  assert.ok(corpus.documents.every((document) =>
    document.path && document.text && /^[a-f0-9]{64}$/u.test(document.sha256) &&
    createHash("sha256").update(document.text, "utf8").digest("hex") === document.sha256,
  ));
  assert.ok(corpus.sourceManifest.every((source) => /^[a-f0-9]{64}$/u.test(source.sha256) && source.byteLength > 0));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "docs/architecture/isabella-governance-core.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "docs/encyclopedia/05-gobernanza-identidad-seguridad.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "docs/research/undermind/deep-searches/workspace-applied/isabella-native-llm-corpus-and-retrieval-architecture.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "docs/research/undermind/deep-searches/workspace-licensing/dual-licensing-governance-and-license-enforcement.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "docs/research/undermind/source-documents/workspace-applied/investigacion-integral/Mapa-maestro-de-evidencia.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "security/pqc-bridge/README.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "security/pqc-bridge/docs/TAMV-PQC-BRIDGE-INTEGRATION.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "security/pqc-bridge/docs/THREAT-MODEL.md"));
  assert.ok(corpus.sourceManifest.some((source) => source.path === "security/pqc-bridge/docs/OPERATIONS-RUNBOOK.md"));
  assert.ok(!corpus.sourceManifest.some((source) => /\b(CV|Carta_YUN|ISABELLA_Dr_Miguel_Zapata_Ros)\.txt$/iu.test(source.path)), "personal and affiliation documents must not enter the public retrieval corpus");
  assert.match(corpus.semantics, /no verifican la verdad/u);
});

test("el índice conserva secciones repetidas con identificadores estables y únicos", () => {
  const sections = splitDocumentSections("# Inicio\nTexto inicial.\n## Marco\nContenido A.\n## Marco\nContenido B.", "Documento");
  assert.deepEqual(sections.map(({ slug }) => slug), ["inicio", "marco", "marco-2"]);
  assert.equal(sections[1].level, 2);
  assert.match(sections[2].text, /Contenido B/u);
});

test("la fragmentación conserva documentos largos completos sin superar el límite por sección", () => {
  const paragraphs = Array.from({ length: 900 }, (_, index) => `Párrafo ${index}: ${"contenido verificable ".repeat(8)}`);
  const source = `# Documento extenso\n\n${paragraphs.join("\n\n")}`;
  const sections = splitDocumentSections(source, "Documento");
  assert.ok(sections.length > 1);
  assert.ok(sections.every((section) => section.text.length <= 24_000));
  assert.equal(sections.map((section) => section.text).join(""), source.trim());
  assert.ok(sections.every((section) => section.slug === "documento-extenso"));
});

test("ORION aplica el filtro de etiquetas y reporta el tamaño real del conjunto buscado", () => {
  const corpus = {
    schemaVersion: 2,
    documents: [
      { id: "doc:security", title: "seguridad", path: "docs/security.md", text: "Gobernanza y seguridad", tags: ["seguridad"], verified: true },
      { id: "doc:ethics", title: "ética", path: "docs/ethics.md", text: "Gobernanza y ética", tags: ["etica"], verified: true },
    ],
  };
  const result = searchCorpus(corpus, { query: "gobernanza", tags: ["seguridad"] });
  assert.equal(result.searchedDocuments, 1);
  assert.deepEqual(result.artifacts.map((artifact) => artifact.artifactId), ["doc:security"]);
});

test("el corpus versionado conserva las secciones actuales del README y la presentación", () => {
  const committed = JSON.parse(readFileSync(new URL("../data/isabella/corpus.json", import.meta.url), "utf8"));
  const regenerated = buildCorpus();
  for (const path of ["README.md", "docs/presentation/tamv-executive-brief.md"]) {
    const manifest = regenerated.sourceManifest.find((source) => source.path === path);
    const sections = regenerated.documents.filter((document) => document.path === path);
    assert.ok(manifest && sections.length > 0, `la fuente debe estar indexada: ${path}`);
    assert.deepEqual(committed.sourceManifest.filter((source) => source.path === path), [manifest], path);
    const indexed = committed.documents.filter((document) => document.path === path);
    assert.deepEqual(indexed.map(({ id }) => id), sections.map(({ id }) => id), path);
    for (const [index, section] of indexed.entries()) {
      const contentHash = createHash("sha256").update(section.text, "utf8").digest("hex");
      assert.equal(section.sha256, contentHash, section.id);
      assert.equal(contentHash, sections[index].sha256, section.id);
    }
  }
});
