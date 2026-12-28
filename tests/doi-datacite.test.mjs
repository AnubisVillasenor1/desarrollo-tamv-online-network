import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDataCitePayload,
  dataCiteConfig,
  dataCiteStatus,
  DoiError,
  mintDoi,
} from "../lib/research/doi-datacite.ts";

const ENV = {
  DATACITE_REPOSITORY_ID: "TAMV.TEST",
  DATACITE_PASSWORD: "secreto-de-prueba",
  TAMV_DOI_PREFIX: "10.5072",
};

const INPUT = {
  title: "Evidencia TAMV: anclaje verificable",
  creators: ["Villaseñor, Anubis"],
  publisher: "TAMV Online Network",
  publicationYear: 2026,
  resourceTypeGeneral: "Text",
  url: "https://tamv.online/evidencia/1",
  description: "Depósito de prueba con metadatos completos.",
};

test("DataCite falla cerrado sin credenciales o prefijo", () => {
  const empty = dataCiteConfig({});
  assert.equal(empty.configured, false);
  assert.deepEqual(empty.blockedBy.length, 3);

  const badPrefix = dataCiteConfig({ ...ENV, TAMV_DOI_PREFIX: "no-es-prefijo" });
  assert.equal(badPrefix.configured, false);

  const insecureApi = dataCiteConfig({ ...ENV, DATACITE_API_URL: "http://api.datacite.org" });
  assert.equal(insecureApi.configured, false);

  assert.equal(dataCiteStatus({}).ready, false);
  assert.equal(dataCiteStatus(ENV).ready, true);
});

test("Payload JSON:API kernel-4 con prefijo y sufijo válidos", () => {
  const { doi, payload } = buildDataCitePayload(INPUT, "10.5072");
  assert.match(doi, /^10\.5072\/tamv\.[a-f0-9]{10}\.[a-f0-9]{8}$/);
  const attributes = payload.data.attributes;
  assert.equal(attributes.doi, doi);
  assert.equal(attributes.event, "publish");
  assert.deepEqual(attributes.titles, [{ title: INPUT.title }]);
  assert.deepEqual(attributes.creators, [{ name: INPUT.creators[0] }]);
  assert.equal(attributes.types.resourceTypeGeneral, "Text");
  assert.equal(attributes.schemaVersion, "http://datacite.org/schema/kernel-4");

  assert.throws(
    () => buildDataCitePayload({ ...INPUT, title: " " }, "10.5072"),
    (error) => error instanceof DoiError && error.code === "DOI_METADATA_INVALID",
  );
  assert.throws(
    () => buildDataCitePayload({ ...INPUT, resourceTypeGeneral: "Inventado" }, "10.5072"),
    (error) => error instanceof DoiError && error.code === "DOI_METADATA_INVALID",
  );
  assert.throws(
    () => buildDataCitePayload({ ...INPUT, suffix: "sufijo con espacios" }, "10.5072"),
    (error) => error instanceof DoiError && error.code === "DOI_METADATA_INVALID",
  );
});

test("mintDoi acuña contra DataCite con autenticación básica", async () => {
  let captured;
  const fetchImpl = async (url, init) => {
    captured = { url, init };
    const body = JSON.parse(init.body);
    return new Response(
      JSON.stringify({
        data: { id: body.data.attributes.doi, attributes: { state: "findable", created: "2026-12-27T00:00:00Z" } },
      }),
      { status: 201, headers: { "content-type": "application/vnd.api+json" } },
    );
  };
  const minted = await mintDoi({ ...INPUT, suffix: "tamv.prueba.1" }, { env: ENV, fetchImpl });
  assert.equal(minted.doi, "10.5072/tamv.prueba.1");
  assert.equal(minted.state, "findable");
  assert.equal(minted.resolverUrl, "https://doi.org/10.5072/tamv.prueba.1");
  assert.equal(captured.url, "https://api.datacite.org/dois");
  assert.equal(captured.init.method, "POST");
  const expectedAuth = `Basic ${Buffer.from("TAMV.TEST:secreto-de-prueba").toString("base64")}`;
  assert.equal(captured.init.headers.authorization, expectedAuth);
  assert.equal(captured.init.headers["content-type"], "application/vnd.api+json");
});

test("mintDoi traduce rechazos de DataCite sin fingir éxito", async () => {
  const unauthorized = async () => new Response(JSON.stringify({ errors: [{ title: "Unauthorized" }] }), { status: 401 });
  await assert.rejects(
    () => mintDoi(INPUT, { env: ENV, fetchImpl: unauthorized }),
    (error) => error instanceof DoiError && error.code === "DOI_AUTH_FAILED",
  );

  const invalid = async () =>
    new Response(JSON.stringify({ errors: [{ title: "Invalid metadata", detail: "title missing" }] }), { status: 422 });
  await assert.rejects(
    () => mintDoi(INPUT, { env: ENV, fetchImpl: invalid }),
    (error) => error instanceof DoiError && error.code === "DOI_METADATA_REJECTED",
  );

  const limited = async () => new Response("{}", { status: 429 });
  await assert.rejects(
    () => mintDoi(INPUT, { env: ENV, fetchImpl: limited }),
    (error) => error instanceof DoiError && error.code === "DOI_RATE_LIMITED",
  );

  const down = async () => {
    throw new Error("EAI_AGAIN");
  };
  await assert.rejects(
    () => mintDoi(INPUT, { env: ENV, fetchImpl: down }),
    (error) => error instanceof DoiError && error.code === "DOI_UNREACHABLE",
  );

  const mismatch = async () => new Response(JSON.stringify({ data: { id: "10.9999/otro" } }), { status: 201 });
  await assert.rejects(
    () => mintDoi({ ...INPUT, suffix: "tamv.prueba.2" }, { env: ENV, fetchImpl: mismatch }),
    (error) => error instanceof DoiError && error.code === "DOI_RESPONSE_INVALID",
  );

  await assert.rejects(
    () => mintDoi(INPUT, { env: {}, fetchImpl: unauthorized }),
    (error) => error instanceof DoiError && error.code === "DOI_CONFIG_INVALID",
  );
});
