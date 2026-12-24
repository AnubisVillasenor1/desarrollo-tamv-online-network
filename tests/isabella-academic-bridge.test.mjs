import assert from "node:assert/strict";
import test from "node:test";

import {
  ACADEMIC_BRIDGE_LIMITS,
  ACADEMIC_BRIDGE_SCHEMA,
  ACADEMIC_BRIDGE_VERIFICATION,
  ACADEMIC_PROVIDER_IDS,
  ACADEMIC_PROVIDERS,
  AcademicBridgeError,
  describeAcademicProviders,
  fetchOrcidWorks,
  parseAcademicSearchInput,
  searchAcademicSources,
} from "../lib/isabella/academic-bridge.ts";
import { handleIsabellaRequest } from "../lib/isabella/api.ts";

const FIXED_NOW = () => new Date("2026-12-24T12:00:00.000Z");
const jsonResponse = (value, init = {}) => new Response(JSON.stringify(value), {
  status: init.status ?? 200,
  headers: { "content-type": "application/json", ...(init.headers ?? {}) },
});

function hostOf(url) {
  return new URL(String(url)).hostname;
}

test("registro académico declara exactamente diez destinos con verificación UNVERIFIED", () => {
  assert.equal(ACADEMIC_PROVIDER_IDS.length, 10);
  assert.equal(ACADEMIC_PROVIDERS.length, 10);
  assert.deepEqual(ACADEMIC_PROVIDERS.map((item) => item.id), [...ACADEMIC_PROVIDER_IDS]);
  for (const expected of ["redhat", "alphaxiv", "mendeley", "zenodo", "figshare", "orcid", "osf", "avixa", "github", "frontiers"]) {
    assert.ok(ACADEMIC_PROVIDER_IDS.includes(expected), expected);
  }
  for (const provider of ACADEMIC_PROVIDERS) {
    assert.equal(provider.operationalVerification, "UNVERIFIED");
    if (provider.access === "credentialed") assert.ok(provider.credentialEnv, provider.id);
    else assert.equal(provider.credentialEnv, undefined, provider.id);
  }
  const secret = "token-super-secreto-que-no-debe-salir-123456";
  const described = describeAcademicProviders({ MENDELEY_ACCESS_TOKEN: secret, ALPHAXIV_MCP_API_KEY: secret });
  const serialized = JSON.stringify(described);
  assert.equal(serialized.includes(secret), false);
  assert.equal(described.providers.find((provider) => provider.id === "mendeley").configured, true);
  assert.equal(describeAcademicProviders({}).providers.find((provider) => provider.id === "alphaxiv").configured, false);
  assert.equal(described.verification, "UNVERIFIED");
});

test("la validación de búsqueda académica falla cerrado con límites explícitos", () => {
  const defaults = parseAcademicSearchInput({ query: "  gobernanza   algorítmica " });
  assert.equal(defaults.query, "gobernanza algorítmica");
  assert.equal(defaults.providers.length, 10);
  assert.equal(defaults.limitPerProvider, ACADEMIC_BRIDGE_LIMITS.defaultLimitPerProvider);
  assert.equal(defaults.timeoutMs, ACADEMIC_BRIDGE_LIMITS.defaultTimeoutMs);

  const deduped = parseAcademicSearchInput({ query: "open science", providers: ["osf", "osf", "github"] });
  assert.deepEqual(deduped.providers, ["osf", "github"]);

  for (const bad of [
    null,
    {},
    { query: "x" },
    { query: "a".repeat(201) },
    { query: "ok", providers: [] },
    { query: "ok", providers: ["desconocido"] },
    { query: "ok", providers: ["osf"], limit_per_provider: 0 },
    { query: "ok", providers: ["osf"], limit_per_provider: 1.5 },
    { query: "ok", providers: ["osf"], limit_per_provider: 11 },
    { query: "ok", providers: ["osf"], timeout_ms: 500 },
    { query: "ok", providers: ["osf"], timeout_ms: 20000 },
  ]) {
    assert.throws(() => parseAcademicSearchInput(bad), AcademicBridgeError);
  }
});

test("proveedores públicos fijos se normalizan sin credenciales, sin PII y con límites de transporte", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    const href = new URL(String(url));
    seen.push({ href, init });
    assert.equal(init.redirect, "error");
    assert.equal(init.credentials, "omit");
    assert.ok(init.signal instanceof AbortSignal);
    switch (href.hostname) {
      case "access.redhat.com":
        return jsonResponse({ response: { docs: [{ id: "490453", publishedTitle: "OpenShift support", abstract: "Guía pública", view_uri: "https://access.redhat.com/solutions/490453", documentKind: "Solution" }] } });
      case "pub.orcid.org":
        return jsonResponse({ "expanded-result": [{ "orcid-id": "0000-0002-1825-0097", "credit-name": "Josiah Researcher", email: ["privado@example.org"], "institution-name": ["Universidad Ejemplo"] }] });
      case "api.osf.io":
        return jsonResponse({ data: [{ id: "abc12", attributes: { title: "OSF preprint", description: "Resumen", date_published: "2026-01-02", doi: "10.31219/osf.io/abc12" } }] });
      case "api.crossref.org":
        return jsonResponse({ message: { items: [{ DOI: "10.3389/fbloc.2026.123456", title: ["Frontiers paper"], author: [{ given: "Ada", family: "Lovelace" }], issued: { "date-parts": [[2026, 5, 4]] }, type: "journal-article" }] } });
      case "www.avixa.org":
        return jsonResponse({ results: [{ title: "Audio article", url: "/explore/articles/audio", contentType: "Articles" }] });
      default:
        throw new Error("host inesperado " + href.hostname);
    }
  };

  const result = await searchAcademicSources({
    query: "gobernanza abierta",
    providers: ["redhat", "orcid", "osf", "frontiers", "avixa"],
    limit_per_provider: 2,
    timeout_ms: 3000,
  }, { fetchImpl, env: {}, now: FIXED_NOW });

  assert.equal(result.schema, ACADEMIC_BRIDGE_SCHEMA);
  assert.equal(result.verification, ACADEMIC_BRIDGE_VERIFICATION);
  assert.equal(result.status, "COMPLETED");
  assert.equal(result.records.length, 5);
  assert.equal(result.startedAt, "2026-12-24T12:00:00.000Z");
  assert.deepEqual(result.providersCompleted, ["redhat", "orcid", "osf", "frontiers", "avixa"]);
  assert.equal(seen.length, 5);

  const byProvider = Object.fromEntries(result.records.map((record) => [record.provider, record]));
  assert.equal(byProvider.redhat.title, "OpenShift support");
  assert.equal(byProvider.redhat.url, "https://access.redhat.com/solutions/490453");
  assert.equal(byProvider.orcid.recordId.startsWith("orcid:"), true);
  assert.equal(byProvider.orcid.url, "https://orcid.org/0000-0002-1825-0097");
  assert.equal(JSON.stringify(result).includes("privado@example.org"), false, "ORCID no debe filtrar correos");
  assert.equal(byProvider.osf.doi, "10.31219/osf.io/abc12");
  assert.equal(byProvider.frontiers.doi, "10.3389/fbloc.2026.123456");
  assert.equal(byProvider.frontiers.publishedAt, "2026-05-04T00:00:00.000Z");
  assert.equal(byProvider.frontiers.authors[0], "Ada Lovelace");
  assert.equal(byProvider.avixa.url, "https://www.avixa.org/explore/articles/audio");

  for (const record of result.records) {
    assert.match(record.provenance.metadataDigestSha256, /^[a-f0-9]{64}$/);
    assert.equal(record.retrievedAt, "2026-12-24T12:00:00.000Z");
    assert.equal(record.provenance.retrievedAt, "2026-12-24T12:00:00.000Z");
  }
  for (const entry of result.providerResults) {
    assert.equal(entry.status, "COMPLETED");
    assert.equal(entry.access, "public");
    assert.equal(entry.count, 1);
  }
});

test("proveedores con credencial no configurada quedan UNCONFIGURED sin tocar la red", async () => {
  let calls = 0;
  const result = await searchAcademicSources({
    query: "mendeley alphaXiv",
    providers: ["mendeley", "alphaxiv"],
  }, {
    env: {},
    fetchImpl: async () => { calls += 1; throw new Error("no debe llamarse"); },
    now: FIXED_NOW,
  });
  assert.equal(calls, 0);
  assert.equal(result.status, "FAILED");
  assert.equal(result.records.length, 0);
  for (const provider of result.providerResults) {
    assert.equal(provider.status, "UNCONFIGURED");
    assert.equal(provider.errorCode, "UNCONFIGURED");
    assert.equal(provider.count, 0);
  }
});

test("Mendeley usa token de servidor, lo envía sólo al host fijo y nunca lo devuelve", async () => {
  const token = "mendeley-token-0123456789abcdef";
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: new URL(String(url)), init });
    return jsonResponse([{
      id: "m1",
      title: "Catalog paper",
      abstract: "Abstract",
      year: 2025,
      doi: "10.1016/j.example.2025.01",
      authors: [{ first_name: "Ada", last_name: "Lovelace" }],
      type: "journal",
    }]);
  };
  const result = await searchAcademicSources({
    query: "catalog paper",
    providers: ["mendeley"],
    limit_per_provider: 3,
  }, { env: { MENDELEY_ACCESS_TOKEN: token }, fetchImpl, now: FIXED_NOW });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.hostname, "api.mendeley.com");
  assert.equal(calls[0].url.pathname, "/search/catalog");
  assert.equal(calls[0].init.headers.authorization, `Bearer ${token}`);
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(result.status, "COMPLETED");
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].authors[0], "Ada Lovelace");
  assert.equal(result.records[0].publishedAt, "2025-01-01T00:00:00.000Z");
  assert.equal(JSON.stringify(result).includes(token), false, "el token nunca debe aparecer en la respuesta");

  const invalid = await searchAcademicSources({ query: "catalog paper", providers: ["mendeley"] }, {
    env: { MENDELEY_ACCESS_TOKEN: "corto" },
    fetchImpl,
    now: FIXED_NOW,
  });
  assert.equal(invalid.providerResults[0].status, "FAILED");
  assert.equal(invalid.providerResults[0].errorCode, "CREDENTIAL_INVALID");
});

test("alphaXiv completa handshake MCP sin estado y normaliza discover_papers", async () => {
  const key = "alphaxiv-key-0123456789abcdef";
  const calls = [];
  const fetchImpl = async (url, init) => {
    const parsed = JSON.parse(init.body);
    calls.push({ host: hostOf(url), init, method: parsed.method, params: parsed.params });
    assert.equal(new URL(url).pathname, "/mcp/v1");
    assert.equal(init.headers.authorization, `Bearer ${key}`);
    assert.equal(init.redirect, "error");
    if (parsed.method === "initialize") {
      return jsonResponse({ jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-11-25", capabilities: {} } });
    }
    if (parsed.method === "notifications/initialized") {
      return new Response(null, { status: 202 });
    }
    assert.equal(parsed.method, "tools/call");
    assert.equal(parsed.params.name, "discover_papers");
    return jsonResponse({
      jsonrpc: "2.0",
      id: 2,
      result: {
        content: [{ type: "text", text: JSON.stringify([{ paper_id: "p1", title: "Alpha paper", authors: ["A B"], publication_date: "2026-02-03", doi: "10.48550/arXiv.2601.00001" }]) }],
      },
    });
  };
  const result = await searchAcademicSources({
    query: "alphaXiv paper",
    providers: ["alphaxiv"],
    limit_per_provider: 2,
  }, { env: { ALPHAXIV_MCP_API_KEY: key }, fetchImpl, now: FIXED_NOW });

  assert.equal(calls.length, 3);
  assert.deepEqual(calls.map((call) => call.method), ["initialize", "notifications/initialized", "tools/call"]);
  assert.equal(result.status, "COMPLETED");
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].provider, "alphaxiv");
  assert.equal(result.records[0].title, "Alpha paper");
  assert.equal(result.records[0].publishedAt, "2026-02-03T00:00:00.000Z");
  assert.equal(JSON.stringify(result).includes(key), false);
});

test("Zenodo, Figshare y GitHub delegan en literary-engine y aíslan fallos", async () => {
  const delegated = [];
  const literarySearch = async (input) => {
    delegated.push(input);
    const provider = input.providers[0];
    if (provider === "github") {
      return {
        providerResults: [{ provider, status: "FAILED", records: [], durationMs: 1, errorCode: "PROVIDER_TIMEOUT" }],
        records: [],
      };
    }
    return {
      providerResults: [{
        provider,
        status: "COMPLETED",
        durationMs: 1,
        records: [{
          recordId: `${provider}:1`,
          provider,
          providerRecordId: "id-1",
          title: `Title ${provider}`,
          authors: ["Author"],
          doi: provider === "zenodo" ? "10.5281/zenodo.19436662" : undefined,
          retrievedAt: "2026-12-24T12:00:00.000Z",
          provenance: { provider, endpoint: "https://example", retrievedAt: "2026-12-24T12:00:00.000Z", metadataDigestSha256: "0".repeat(64) },
        }],
        records2: [],
      }],
    };
  };
  const result = await searchAcademicSources({
    query: "isabella governance",
    providers: ["zenodo", "figshare", "github"],
    limit_per_provider: 2,
    timeout_ms: 4000,
  }, { env: {}, literarySearch, now: FIXED_NOW });

  assert.equal(delegated.length, 3);
  assert.deepEqual(delegated.map((input) => input.providers[0]).sort(), ["figshare", "github", "zenodo"]);
  for (const input of delegated) {
    assert.equal(input.query, "isabella governance");
    assert.equal(input.limit, 2);
    assert.equal(input.timeoutMs, 4000);
  }
  assert.equal(result.status, "PARTIAL");
  assert.deepEqual(result.providersCompleted.sort(), ["figshare", "zenodo"]);
  const github = result.providerResults.find((item) => item.id === "github");
  assert.equal(github.status, "FAILED");
  assert.equal(github.errorCode, "PROVIDER_TIMEOUT");
  assert.equal(result.records.length, 2);
  const zenodo = result.records.find((record) => record.provider === "zenodo");
  assert.equal(zenodo.doi, "10.5281/zenodo.19436662");
  assert.equal(zenodo.provenance.endpoint, "https://zenodo.org");
});

test("respuestas sobredimensionadas, redirecciones e errores HTTP fallan por proveedor", async () => {
  const oversized = await searchAcademicSources({ query: "overflow", providers: ["osf"] }, {
    env: {},
    fetchImpl: async () => new Response("x".repeat(ACADEMIC_BRIDGE_LIMITS.maxResponseBytes + 1), { status: 200, headers: { "content-type": "application/json" } }),
    now: FIXED_NOW,
  });
  assert.equal(oversized.providerResults[0].status, "FAILED");
  assert.equal(oversized.providerResults[0].errorCode, "RESPONSE_TOO_LARGE");
  assert.equal(oversized.status, "FAILED");

  const redirect = await searchAcademicSources({ query: "redirect", providers: ["osf"] }, {
    env: {},
    fetchImpl: async () => { throw new TypeError("redirect blocked"); },
    now: FIXED_NOW,
  });
  assert.equal(redirect.providerResults[0].status, "FAILED");
  assert.equal(redirect.providerResults[0].errorCode, "NETWORK_ERROR");

  const rateLimited = await searchAcademicSources({ query: "rate", providers: ["osf"] }, {
    env: {},
    fetchImpl: async () => new Response("{}", { status: 429 }),
    now: FIXED_NOW,
  });
  assert.equal(rateLimited.providerResults[0].errorCode, "RATE_LIMITED");
});

test("lectura de trabajos ORCID valida el iD y no devuelve datos de contacto", async () => {
  await assert.rejects(() => fetchOrcidWorks({ orcid_id: "1234" }), AcademicBridgeError);
  const fetchImpl = async (url, init) => {
    assert.equal(new URL(url).pathname, "/v3.0/0000-0002-1825-0097/works");
    assert.equal(init.redirect, "error");
    return jsonResponse({
      group: [{
        "work-summary": [{
          "put-code": 1,
          title: { title: { value: "Obra de prueba" } },
          "external-ids": { "external-id": [{ "external-id-type": "doi", "external-id-value": "10.0000/prueba.0001" }] },
          type: "preprint",
          "publication-date": { year: { value: "2026" }, month: { value: "10" }, day: { value: "16" } },
        }],
      }],
    });
  };
  const result = await fetchOrcidWorks({ orcid_id: "0000-0002-1825-0097" }, { fetchImpl, env: {}, now: FIXED_NOW });
  assert.equal(result.status, "COMPLETED");
  assert.equal(result.count, 1);
  assert.equal(result.records[0].title, "Obra de prueba");
  assert.equal(result.records[0].doi, "10.0000/prueba.0001");
  assert.equal(result.records[0].url, "https://doi.org/10.0000/prueba.0001");
  assert.equal(result.records[0].publishedAt, "2026-10-16T00:00:00.000Z");
  assert.equal(result.verification, "UNVERIFIED");
});

test("ISA-API expone el puente académico con token interno y entradas validadas", async () => {
  const token = "token-puente-academico-0123456789";
  const call = (method, path, body, authToken = token, academic = undefined) => handleIsabellaRequest(
    new Request(`http://localhost/api/v1/isabella/${path}`, {
      method,
      headers: {
        authorization: `Bearer ${authToken}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    path.split("/"),
    { env: { TAMV_INTERNAL_API_TOKEN: token }, academic },
  );

  const unauthorized = await call("GET", "academic/providers", undefined, "otro-token");
  assert.equal(unauthorized.status, 401);

  const providers = await call("GET", "academic/providers");
  assert.equal(providers.status, 200);
  const providersBody = await providers.json();
  assert.equal(providersBody.data.providers.length, 10);
  assert.equal(providersBody.data.verification, "UNVERIFIED");

  const invalid = await call("POST", "academic/search", { query: "x" });
  assert.equal(invalid.status, 422);
  assert.equal((await invalid.json()).error, "INVALID_ACADEMIC_QUERY");

  const fetchImpl = async (url) => {
    assert.equal(new URL(url).hostname, "api.osf.io");
    return jsonResponse({ data: [{ id: "osf1", attributes: { title: "OSF governance", date_published: "2026-03-01" } }] });
  };
  const search = await call("POST", "academic/search", {
    query: "governance",
    providers: ["osf"],
    limit_per_provider: 1,
  }, token, { fetchImpl, env: {}, now: FIXED_NOW });
  assert.equal(search.status, 200);
  const searchBody = await search.json();
  assert.equal(searchBody.success, true);
  assert.equal(searchBody.data.status, "COMPLETED");
  assert.equal(searchBody.data.records.length, 1);
  assert.equal(searchBody.data.records[0].title, "OSF governance");

  const worksInvalid = await call("POST", "academic/orcid/works", { orcid_id: "nope" });
  assert.equal(worksInvalid.status, 422);
  assert.equal((await worksInvalid.json()).error, "INVALID_ORCID_ID");

  const works = await call("POST", "academic/orcid/works", { orcid_id: "0000-0002-1825-0097" }, token, {
    env: {},
    now: FIXED_NOW,
    fetchImpl: async (url) => {
      assert.equal(new URL(url).hostname, "pub.orcid.org");
      return jsonResponse({ group: [{ "work-summary": [{ "put-code": 1, title: { title: { value: "Trabajo" } }, type: "preprint" }] }] });
    },
  });
  assert.equal(works.status, 200);
  const worksBody = await works.json();
  assert.equal(worksBody.data.records[0].title, "Trabajo");
});
