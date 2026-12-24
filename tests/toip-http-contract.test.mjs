import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
  ToipHttpError,
  handleToipRouteError,
  parseRecordPayload,
  parseVerifyPayload,
  readToipBody,
  toipJson,
} from "../lib/toip/http.ts";
import { ToipError } from "../lib/toip/errors.ts";
import { ToipConfigurationError, resolveToipOperatorSigner } from "../lib/toip/runtime.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

function jsonRequest(body, headers = {}) {
  return new Request("http://localhost/api/v1/toip/verify", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

test("parseVerifyPayload accepts text or base64 content and validates the claim", () => {
  const text = parseVerifyPayload({ content: "hola TOIP" });
  assert.equal(text.content.toString("utf8"), "hola TOIP");
  assert.equal(text.claimedClassification, null);

  const decoded = parseVerifyPayload({
    content_b64: Buffer.from("contenido", "utf8").toString("base64"),
    claimed_classification: "PRIMARY",
  });
  assert.equal(decoded.content.toString("utf8"), "contenido");
  assert.equal(decoded.claimedClassification, "PRIMARY");

  assert.throws(() => parseVerifyPayload(null), /objeto JSON/);
  assert.throws(() => parseVerifyPayload({}), /content o content_b64/);
  assert.throws(() => parseVerifyPayload({ content: "x", claimed_classification: "OTHER" }), /PRIMARY o DERIVED/);
  assert.throws(() => parseVerifyPayload({ content_b64: "" }), /base64 no vacío/);
  assert.throws(() => parseVerifyPayload({ content_b64: "%%%no-base64%%%" }), /no es base64 válido/);
});

test("parseRecordPayload requires a record and bounds declared content", () => {
  assert.deepEqual(parseRecordPayload({ record: { payload: {}, signature: {} } }).content, null);
  const withContent = parseRecordPayload({
    record: { payload: {}, signature: {} },
    content_b64: Buffer.from("abc").toString("base64"),
  });
  assert.equal(withContent.content?.toString("utf8"), "abc");
  assert.throws(() => parseRecordPayload({}), /debe incluir record/);
  assert.throws(
    () => parseRecordPayload({ record: {}, content_b64: "x".repeat(7_000_000) }),
    /excede 5 MiB/,
  );
});

test("TOIP route errors map to stable HTTP codes without leaking internals", async () => {
  const httpError = handleToipRouteError(new ToipHttpError(413, "TOIP_CONTENT_TOO_LARGE", "demasiado grande"));
  assert.equal(httpError.status, 413);
  assert.equal((await httpError.json()).code, "TOIP_CONTENT_TOO_LARGE");

  const rule = handleToipRouteError(new ToipError("Firma inválida"));
  assert.equal(rule.status, 422);
  assert.deepEqual(await rule.json(), { error: "Firma inválida", code: "TOIP_RULE_VIOLATION" });

  const config = handleToipRouteError(new ToipConfigurationError("TOIP_LOG_SEED_B64 no está configurado."));
  assert.equal(config.status, 503);
  assert.equal((await config.json()).code, "TOIP_NOT_CONFIGURED");

  const unavailable = handleToipRouteError(Object.assign(new Error("connect"), { code: "ECONNREFUSED" }));
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).code, "TOIP_STORE_UNAVAILABLE");

  const internal = handleToipRouteError(new Error("detalle secreto de conexión"));
  assert.equal(internal.status, 500);
  assert.doesNotMatch(JSON.stringify(await internal.json()), /detalle secreto/);
});

test("TOIP JSON responses are never cached and declare nosniff", async () => {
  const response = toipJson({ status: "ok" }, 201);
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.match(response.headers.get("content-type") ?? "", /application\/json/);
});

test("readToipBody rejects non JSON bodies with TOIP error codes", async () => {
  await assert.rejects(readToipBody(new Request("http://localhost/x", { method: "POST", body: "x=1" })), (error) => {
    assert.equal(error.code, "TOIP_JSON_REQUIRED");
    return true;
  });
  await assert.rejects(readToipBody(jsonRequest("{ not json")), (error) => {
    assert.equal(error.code, "TOIP_BODY_INVALID");
    return true;
  });
});

test("operator signer fails closed in production and is ephemeral in development", () => {
  assert.throws(() => resolveToipOperatorSigner({ NODE_ENV: "production" }), /TOIP_LOG_SEED_B64/);
  const ephemeral = resolveToipOperatorSigner({ NODE_ENV: "development" });
  assert.equal(ephemeral.mode, "ephemeral");
  const configured = resolveToipOperatorSigner({
    NODE_ENV: "production",
    TOIP_LOG_SEED_B64: Buffer.alloc(32, 9).toString("base64"),
  });
  assert.equal(configured.mode, "configured");
  assert.equal(configured.signer.issuerId, "toip-log-operator");
});

test("write routes require a moderator session and every TOIP route is node-only and dynamic", () => {
  const writeRoutes = ["app/api/v1/toip/records/route.ts", "app/api/v1/toip/issuers/route.ts"];
  for (const route of writeRoutes) {
    const source = read(route);
    assert.match(source, /requireToipOperator\(request\)/, `${route} must authorize the operator`);
    assert.match(source, /if \(!operator\.ok\) return operator\.response/);
    assert.match(source, /enforcePublicRateLimit/);
  }

  const readRoutes = [
    "app/api/v1/toip/health/route.ts",
    "app/api/v1/toip/verify/route.ts",
    "app/api/v1/toip/records/[id]/route.ts",
    "app/api/v1/toip/records/[id]/proof/route.ts",
    "app/api/v1/toip/lineage/[id]/route.ts",
    "app/api/v1/toip/log/checkpoint/route.ts",
    "app/api/v1/toip/log/integrity/route.ts",
  ];
  for (const route of [...writeRoutes, ...readRoutes]) {
    const source = read(route);
    assert.match(source, /export const runtime = "nodejs"/);
    assert.match(source, /export const dynamic = "force-dynamic"/);
    assert.match(source, /export const revalidate = 0/);
    assert.match(source, /handleToipRouteError\(error\)/);
  }
  for (const route of readRoutes) {
    assert.match(read(route), /enforceReadOnlyRateLimit/, `${route} must apply the public rate limit`);
  }
});

test("TOIP is documented in OpenAPI, linked from the site and backed by an append-only migration", () => {
  const spec = read("public/openapi.yaml");
  for (const path of [
    "  /api/v1/toip/health:",
    "  /api/v1/toip/verify:",
    "  /api/v1/toip/records:",
    "  /api/v1/toip/issuers:",
    "  /api/v1/toip/records/{id}:",
    "  /api/v1/toip/records/{id}/proof:",
    "  /api/v1/toip/lineage/{id}:",
    "  /api/v1/toip/log/checkpoint:",
    "  /api/v1/toip/log/integrity:",
  ]) {
    assert.ok(spec.includes(path), `missing OpenAPI path ${path.trim()}`);
  }
  assert.match(spec, /#\/components\/schemas\/ToipVerification/);
  assert.match(spec, /#\/components\/schemas\/ToipInclusionProof/);

  assert.ok(existsSync(resolve(process.cwd(), "app/toip/page.tsx")));
  assert.ok(existsSync(resolve(process.cwd(), "components/toip/toip-verifier.tsx")));
  assert.match(read("app/sitemap.ts"), /"\/toip"/);
  assert.match(read("lib/navigation.ts"), /href: "\/toip"/);
  assert.match(read("app/toip/page.tsx"), /ToipVerifier/);
  assert.match(read("app/toip/page.tsx"), /append-only/);

  const migration = read("migrations/0066_toip_provenance_log.sql");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.toip_log/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.toip_issuers/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.toip_checkpoints/);
  assert.match(migration, /TRUNCATE/);
});
