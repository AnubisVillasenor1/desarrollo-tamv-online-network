import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { answerQuestion, warmAnswerIndex } from "../lib/isabella/answer.ts";
import { CORPUS_CACHE_TTL_MS, invalidateCorpusCache, loadCorpus } from "../lib/isabella/api.ts";
import { ISABELLA_EVAL_CASES, runIsabellaEval } from "../lib/isabella/eval.ts";
import { searchCorpus, warmOrionIndex } from "../lib/isabella/orion.ts";

const corpus = JSON.parse(readFileSync(new URL("../data/isabella/corpus.json", import.meta.url), "utf8"));

test("eval harness: fixed set keeps intent, citations and search top-1", () => {
  const report = runIsabellaEval(corpus, { rounds: 2 });
  assert.equal(report.cases, ISABELLA_EVAL_CASES.length);
  assert.equal(report.intentAccuracy, 1, JSON.stringify(report.failures));
  assert.equal(report.citationTop1HitRate, 1, JSON.stringify(report.failures));
  assert.equal(report.citationInSourcesRate, 1, JSON.stringify(report.failures));
  assert.equal(report.searchTop1HitRate, 1, JSON.stringify(report.failures));
  assert.ok(report.fallbackRate > 0 && report.fallbackRate < 1);
  assert.equal(report.answerLatency.samples, ISABELLA_EVAL_CASES.length * 2);
  assert.ok(report.answerLatency.p95Ms >= report.answerLatency.p50Ms);
  assert.ok(report.searchLatency.p95Ms >= report.searchLatency.p50Ms);
  assert.equal(report.nativeMl.dataset, "synthetic-deterministic-v1");
  assert.equal(report.nativeMl.validation.evaluatedRows, 40);
});

test("cached indexes return identical results on repeat and scoped queries", () => {
  assert.ok(warmAnswerIndex(corpus) > 0);
  assert.equal(warmOrionIndex(corpus), corpus.documents.length);
  const first = answerQuestion(corpus, "¿Quién puede silenciar en el foro?");
  const second = answerQuestion(corpus, "¿Quién puede silenciar en el foro?");
  assert.deepEqual(second, first);
  const searchFirst = searchCorpus(corpus, { query: "gobernanza foro", limit: 5 });
  const searchSecond = searchCorpus(corpus, { query: "gobernanza foro", limit: 5 });
  assert.deepEqual(searchSecond, searchFirst);
  const scoped = searchCorpus(corpus, { query: "foro", scopes: ["docs/community"], limit: 5 });
  assert.ok(scoped.artifacts.every((artifact) => artifact.source.startsWith("docs/community/")));
  assert.ok(scoped.searchedDocuments < corpus.documents.length);
});

test("loadCorpus revalidates by TTL and mtime, fail-closed on invalid reload", () => {
  const root = mkdtempSync(join(tmpdir(), "isabella-corpus-"));
  try {
    const dir = join(root, "data", "isabella");
    mkdirSync(dir, { recursive: true });
    const path = join(dir, "corpus.json");
    const write = (marker) => writeFileSync(path, JSON.stringify({
      schemaVersion: 1,
      documents: [{ id: marker, path: "docs/x.md", title: marker, text: "texto de prueba suficiente", verified: false }],
    }));
    invalidateCorpusCache();
    write("uno");
    const t0 = Date.now();
    assert.equal(loadCorpus(root, t0).documents[0].id, "uno");
    // Dentro del TTL no se relee disco aunque el archivo cambie.
    write("dos");
    assert.equal(loadCorpus(root, t0 + 1_000).documents[0].id, "uno");
    // Tras el TTL, mtime/tamaño distintos invalidan y se sirve el corpus nuevo.
    const future = new Date(Date.now() + 5_000);
    utimesSync(path, future, future);
    assert.equal(loadCorpus(root, t0 + CORPUS_CACHE_TTL_MS + 1).documents[0].id, "dos");
    // Recarga inválida tras cambio: fail-closed, no datos viejos en silencio.
    writeFileSync(path, "{no-json");
    const later = new Date(Date.now() + 10_000);
    utimesSync(path, later, later);
    assert.equal(loadCorpus(root, t0 + 2 * CORPUS_CACHE_TTL_MS + 2), null);
    // Otro root no hereda la caché del primero.
    assert.equal(loadCorpus(join(root, "inexistente"), t0), null);
  } finally {
    invalidateCorpusCache();
    rmSync(root, { recursive: true, force: true });
  }
});

test("ORION binds sections to the manifest without granting authority from query terms", async () => {
  const { parseCorpus } = await import("../lib/isabella/corpus-provenance.ts");
  const section = corpus.documents[0];
  const sample = { ...corpus, documents: [section] };
  assert.ok(parseCorpus(sample));
  for (const documents of [
    [section, section], [{ ...section, text: section.text + "!" }],
    [{ ...section, path: "../bad" }], [{ ...section, path: "unlisted.md" }],
  ]) assert.equal(parseCorpus({ ...sample, documents }), null);
  assert.equal(parseCorpus({ ...sample, sourceManifest: [...sample.sourceManifest, sample.sourceManifest[0]] }), null);
  const result = searchCorpus(corpus, { query: "BookPI SHA-256 CAPABILITY AUTHORITY" });
  assert.equal(result.provenance.state, "E1_SOURCE_FOUND");
  assert.equal(result.provenance.grantsAuthority, false);
  assert.ok(result.provenance.sources.length > 0);
  assert.equal(new Set(result.provenance.sources.map(s => s.path)).size, result.provenance.sources.length);
  assert.equal(searchCorpus({ ...corpus, documents: [] }, { query: "BookPI" }).provenance.state, "E0_UNVERIFIED");
});
