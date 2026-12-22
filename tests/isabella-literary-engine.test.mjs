import assert from "node:assert/strict";
import test from "node:test";

import {
  LiteraryEngineError,
  appendResearchLedgerEvent,
  assessClaimAgainstQuote,
  createEvidenceAnchor,
  searchLiterature,
  resolveDoi,
  verifyEvidenceAnchor,
  verifyResearchLedger,
} from "../lib/isabella/literary-engine.ts";

test("el anclaje de evidencia liga el fragmento a una representación exacta", () => {
  const documentText = "Introducción. La muestra incluyó 42 participantes. Conclusión.";
  const quoteText = "La muestra incluyó 42 participantes.";
  const anchor = createEvidenceAnchor({
    documentId: "doc:test:1",
    documentText,
    quoteText,
    extractionVersion: "plain-text-v1",
    location: { page: 3, section: "Métodos" },
  });
  assert.equal(verifyEvidenceAnchor(documentText, anchor), true);
  assert.equal(verifyEvidenceAnchor(documentText + " alterado", anchor), false);
  assert.throws(() => createEvidenceAnchor({
    documentId: "doc:test:1",
    documentText,
    quoteText: "Esta frase no existe.",
    extractionVersion: "plain-text-v1",
  }), (error) => error instanceof LiteraryEngineError && error.code === "QUOTE_NOT_FOUND");
});

test("el evaluador literal no confunde una coincidencia con verdad científica", () => {
  const exact = assessClaimAgainstQuote({
    claimId: "claim:energy-001",
    evidenceId: "evidence:001",
    claim: "El consumo disminuyó un 12%.",
    quoteText: "El consumo disminuyó un 12%. El ensayo fue exploratorio.",
  });
  assert.equal(exact.relation, "supports");
  assert.equal(exact.verifiedScientificTruth, false);
  const weak = assessClaimAgainstQuote({
    claimId: "claim:security-001",
    evidenceId: "evidence:002",
    claim: "El sistema es completamente seguro.",
    quoteText: "Se observaron mejoras en algunas pruebas de seguridad.",
  });
  assert.equal(weak.relation, "undetermined");
  assert.equal(weak.verifiedScientificTruth, false);
});

test("el ledger es append-only por secuencia y detecta alteración de payload", () => {
  const first = appendResearchLedgerEvent([], {
    eventId: "evt-1",
    sessionId: "session-1",
    eventType: "literature.search.completed",
    actorId: "isabella-core",
    payload: { providers: ["crossref"], status: "COMPLETED" },
    occurredAt: "2026-12-19T10:00:00.000Z",
  });
  const second = appendResearchLedgerEvent(first, {
    eventId: "evt-2",
    sessionId: "session-1",
    eventType: "evidence.anchor.created",
    actorId: "isabella-core",
    payload: { evidenceId: "evidence-1" },
    occurredAt: "2026-12-19T10:00:01.000Z",
  });
  assert.equal(verifyResearchLedger(second).valid, true);
  assert.equal(second[1].sequence, 2);
  assert.equal(second[1].previousEventHashSha256, second[0].eventHashSha256);
  assert.throws(() => appendResearchLedgerEvent(second, {
    eventId: "evt-1",
    sessionId: "session-1",
    eventType: "duplicate",
    actorId: "isabella-core",
    payload: {},
  }), (error) => error instanceof LiteraryEngineError && error.code === "LEDGER_EVENT_DUPLICATE");
  const tampered = second.map((event) => ({ ...event }));
  tampered[0].eventType = "literature.search.failed";
  assert.equal(verifyResearchLedger(tampered).valid, false);
});

test("la búsqueda rechaza proveedores no autorizados antes de ejecutar red", async () => {
  await assert.rejects(
    searchLiterature({ query: "federated governance", providers: ["internal"] }),
    (error) => error instanceof LiteraryEngineError && error.code === "PROVIDER_UNSUPPORTED",
  );
  await assert.rejects(
    searchLiterature({ query: "x", providers: ["crossref"] }),
    (error) => error instanceof LiteraryEngineError && error.code === "QUERY_INVALID",
  );
});

test("la búsqueda federada expone fallos parciales por proveedor en vez de ocultarlos", { skip: process.env.ISABELLA_LIT_NETWORK_TESTS !== "1" }, async () => {
  const result = await searchLiterature({
    query: "TAMV Isabella",
    providers: ["crossref", "zenodo"],
    limit: 2,
    timeoutMs: 500,
    executionId: "test-execution",
  });
  assert.equal(result.executionId, "test-execution");
  assert.ok(["COMPLETED", "PARTIAL", "FAILED"].includes(result.status));
  assert.equal(result.providerResults.length, 2);
  assert.equal(result.providersPlanned.length, 2);
  for (const provider of result.providerResults) {
    assert.ok(["COMPLETED", "FAILED", "BLOCKED"].includes(provider.status));
    if (provider.status === "FAILED") assert.ok(provider.errorCode);
  }
});

test("el resolvedor DOI rechaza identificadores malformados antes de contactar la red", async () => {
  await assert.rejects(
    resolveDoi("https://example.com/not-a-doi"),
    (error) => error instanceof LiteraryEngineError && error.code === "DOI_INVALID",
  );
  await assert.rejects(
    resolveDoi("10.1234/doi with spaces"),
    (error) => error instanceof LiteraryEngineError && error.code === "DOI_INVALID",
  );
});

test("invalid provider envelopes are failures, distinct from zero results", async t => {
  t.mock.method(globalThis, "fetch", async url => {
    if (url.hostname === "zenodo.org") return Response.json({ hits: { hits: [] } });
    if (url.hostname === "api.figshare.com") return Response.json([{ id: 1, url_public_html: "javascript:void(0)" }]);
    if (url.hostname === "api.github.com") return Response.json({ items: [null] });
    if (url.hostname === "export.arxiv.org") return new Response("invalid");
    return Response.json({ message: { items: {} } });
  });
  const result = await searchLiterature({ query: "TAMV" });
  assert.equal(result.status, "PARTIAL");
  assert.deepEqual(result.records, []);
  for (const r of result.providerResults) {
    assert.equal(r.status, r.provider === "zenodo" ? "COMPLETED" : "FAILED");
    if (r.status === "FAILED") assert.equal(r.errorCode, "PROVIDER_INVALID_RECORD");
  }
});

test("Crossref lookup and search normalize the same record and reject invalid dates", async t => {
  const item = { DOI: "10.1234/test", title: ["Example"], author: [{ name: "Group" }],
    published: { "date-parts": [[2024, 2, 29]] } };
  t.mock.method(globalThis, "fetch", async url => Response.json({
    message: url.search ? { items: [item, item] } : item,
  }));
  const result = await searchLiterature({ query: "TAMV", providers: ["crossref", "crossref"] });
  const found = await resolveDoi(item.DOI);
  assert.equal(result.records.length, 1);
  assert.equal(found.recordId, result.records[0].recordId);
  assert.deepEqual(found.authors, ["Group"]);
  assert.equal(found.publishedAt, "2024-02-29T00:00:00.000Z");
  await assert.rejects(resolveDoi("10.1234/other"), { code: "DOI_MISMATCH" });
  item.published["date-parts"][0][0] = 2023;
  await assert.rejects(resolveDoi(item.DOI), { code: "PROVIDER_INVALID_RECORD" });
});

test("provider timeouts during response reading stay classified", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(new ReadableStream({
    start(controller) { controller.error(new DOMException("internal", "TimeoutError")); },
  })));
  await assert.rejects(resolveDoi("10.1234/test"), { code: "PROVIDER_TIMEOUT" });
  await assert.rejects(resolveDoi("10.1234/../test"), { code: "DOI_INVALID" });
  await assert.rejects(searchLiterature({ query: "TAMV", limit: NaN }), { code: "INVALID_SEARCH_LIMIT" });
});
