import assert from "node:assert/strict";
import test from "node:test";

import { handleIsabellaRequest, isabellaManifest } from "../lib/isabella/api.ts";
import { appendResearchLedgerEvent, createEvidenceAnchor } from "../lib/isabella/literary-engine.ts";

const env = { TAMV_INTERNAL_API_TOKEN: "token-literario-prueba-0123456789abcdef" };
const documentText = "Introducción. La muestra incluyó 42 participantes. Conclusión.";
const quoteText = "La muestra incluyó 42 participantes.";

const call = (method, path, body, token = env.TAMV_INTERNAL_API_TOKEN) =>
  handleIsabellaRequest(
    new Request(`http://localhost/api/v1/isabella/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    path.split("/"),
    { env },
  );

test("ISA-API expone anclaje y verificación literal sólo con token interno", async () => {
  const unauthorized = await call(
    "POST",
    "literary/anchor",
    { documentId: "doc:1", documentText, quoteText, extractionVersion: "plain-text-v1" },
    "otro-token",
  );
  assert.equal(unauthorized.status, 401);

  const created = await call("POST", "literary/anchor", {
    documentId: "doc:1",
    documentText,
    quoteText,
    extractionVersion: "plain-text-v1",
    location: { page: 3, section: "Métodos" },
  });
  assert.equal(created.status, 200);
  const createdBody = await created.json();
  const anchor = createdBody.data.anchor;
  assert.equal(anchor.quoteText, quoteText);
  assert.equal(anchor.location.page, 3);
  assert.equal(anchor.startOffset, documentText.indexOf(quoteText));
  assert.match(anchor.documentHashSha512, /^[a-f0-9]{128}$/);

  const verified = await call("POST", "literary/verify-anchor", { documentText, anchor });
  assert.equal(verified.status, 200);
  assert.equal((await verified.json()).data.verified, true);

  const tampered = await call("POST", "literary/verify-anchor", { documentText: `${documentText} alterado`, anchor });
  assert.equal(tampered.status, 422);
  assert.equal((await tampered.json()).data.verified, false);
});

test("el anclaje inexistente y las entradas inválidas fallan cerrado con código estable", async () => {
  const missing = await call("POST", "literary/anchor", {
    documentId: "doc:1",
    documentText,
    quoteText: "Fragmento que no está en el documento.",
    extractionVersion: "plain-text-v1",
  });
  assert.equal(missing.status, 422);
  const missingBody = await missing.json();
  assert.equal(missingBody.success, false);
  assert.equal(missingBody.error, "QUOTE_NOT_FOUND");

  const badLocation = await call("POST", "literary/anchor", {
    documentId: "doc:1",
    documentText,
    quoteText,
    extractionVersion: "plain-text-v1",
    location: { page: 0 },
  });
  assert.equal(badLocation.status, 422);
  assert.equal((await badLocation.json()).error, "INVALID_LITERARY_LOCATION");

  const anchor = createEvidenceAnchor({
    documentId: "doc:1",
    documentText,
    quoteText,
    extractionVersion: "plain-text-v1",
  });
  const invalidAnchor = await call("POST", "literary/verify-anchor", {
    documentText,
    anchor: { ...anchor, documentHashSha512: "xyz" },
  });
  assert.equal(invalidAnchor.status, 422);
  assert.equal((await invalidAnchor.json()).error, "INVALID_LITERARY_ANCHOR");

  const oversized = await call("POST", "literary/anchor", {
    documentId: "doc:1",
    documentText: "a".repeat(70_000),
    quoteText,
    extractionVersion: "plain-text-v1",
  });
  assert.equal(oversized.status, 413);
  assert.equal((await oversized.json()).error, "REQUEST_TOO_LARGE");
});

test("la evaluación de afirmaciones no eleva coincidencia literal a verdad científica", async () => {
  const response = await call("POST", "literary/assess-claim", {
    claimId: "claim:1",
    evidenceId: "evidence:1",
    claim: quoteText,
    quoteText: `${quoteText} El ensayo fue exploratorio.`,
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.data.relation, "supports");
  assert.equal(body.data.method, "deterministic");
  assert.equal(body.data.verifiedScientificTruth, false);

  const empty = await call("POST", "literary/assess-claim", {
    claimId: "",
    evidenceId: "evidence:1",
    claim: quoteText,
    quoteText,
  });
  assert.equal(empty.status, 422);
  assert.equal((await empty.json()).error, "INVALID_LITERARY_CLAIM");
});

test("el ledger de investigación se verifica y detecta manipulación del payload", async () => {
  const ledger = appendResearchLedgerEvent([], {
    eventId: "evt-1",
    sessionId: "session-1",
    eventType: "literature.search.completed",
    actorId: "isabella-core",
    payload: { providers: ["crossref"], status: "COMPLETED" },
    occurredAt: "2026-12-19T10:00:00.000Z",
  });

  const verified = await call("POST", "literary/ledger/verify", { events: ledger });
  assert.equal(verified.status, 200);
  const verifiedBody = await verified.json();
  assert.equal(verifiedBody.success, true);
  assert.equal(verifiedBody.data.valid, true);
  assert.equal(verifiedBody.data.eventCount, 1);

  const tampered = await call("POST", "literary/ledger/verify", {
    events: [{ ...ledger[0], payloadHashSha256: "0".repeat(64) }],
  });
  assert.equal(tampered.status, 422);
  const tamperedBody = await tampered.json();
  assert.equal(tamperedBody.success, false);
  assert.equal(tamperedBody.data.valid, false);
  assert.equal(tamperedBody.data.errorCode, "LEDGER_EVENT_HASH_MISMATCH");

  const malformed = await call("POST", "literary/ledger/verify", { events: [{ nope: true }] });
  assert.equal(malformed.status, 422);
  assert.equal((await malformed.json()).error, "INVALID_LITERARY_LEDGER");

  const oversizedLedger = await call("POST", "literary/ledger/verify", {
    events: Array.from({ length: 501 }, () => ledger[0]),
  });
  assert.equal(oversizedLedger.status, 413);
  assert.equal((await oversizedLedger.json()).error, "REQUEST_TOO_LARGE");
});

test("el manifiesto declara la extensión literaria y sus límites", () => {
  const manifest = isabellaManifest();
  for (const endpoint of [
    "POST literary/anchor",
    "POST literary/verify-anchor",
    "POST literary/assess-claim",
    "POST literary/ledger/verify",
  ]) {
    assert.ok(manifest.endpoints.includes(endpoint), endpoint);
  }
  assert.ok(manifest.skills.some((skill) => skill.id === "skill.literary"));
  assert.ok(manifest.limits.some((limit) => limit.includes("verifiedScientificTruth")));
});
