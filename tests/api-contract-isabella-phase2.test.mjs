import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import {
  apiContractError,
  apiErrorEnvelope,
  requestBodyErrorStatus,
  resolveRequestId,
  withContractHeaders,
} from "../lib/api/contract.ts";
import { API_SURFACES, buildCapabilities, externalInferenceConfigured } from "../lib/api/capabilities.ts";
import { handleIsabellaRequest } from "../lib/isabella/api.ts";
import { buildIsabellaStatus } from "../lib/isabella/status.ts";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("error envelope keeps historical error string and adds code/message/requestId", async () => {
  const envelope = apiErrorEnvelope({
    status: 503, message: "El corpus local de Isabella no está disponible.",
    code: "ISABELLA_CORPUS_UNAVAILABLE", requestId: "req-test-0001",
  });
  assert.equal(envelope.success, false);
  assert.equal(envelope.error, "El corpus local de Isabella no está disponible.");
  assert.equal(envelope.code, "ISABELLA_CORPUS_UNAVAILABLE");
  assert.equal(envelope.requestId, "req-test-0001");

  const response = apiContractError({
    status: 429, message: "rate_limit_exceeded", code: "RATE_LIMIT_EXCEEDED",
    requestId: "req-test-0002", retryAfterSeconds: 30, durationMs: 1.25,
  });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("x-request-id"), "req-test-0002");
  assert.equal(response.headers.get("retry-after"), "30");
  assert.match(response.headers.get("server-timing"), /app;dur=1\.3/);
  assert.equal((await response.json()).retryAfterSeconds, 30);
});

test("request id is reflected only when well-formed; body errors map to truthful statuses", () => {
  const good = new Request("http://localhost/", { headers: { "x-request-id": "abc-12345678" } });
  assert.equal(resolveRequestId(good, () => "generated"), "abc-12345678");
  const bad = new Request("http://localhost/", { headers: { "x-request-id": "bad id with spaces" } });
  assert.equal(resolveRequestId(bad, () => "generated-id"), "generated-id");
  assert.equal(requestBodyErrorStatus("payload_too_large"), 413);
  assert.equal(requestBodyErrorStatus("unsupported_media_type"), 415);
  assert.equal(requestBodyErrorStatus("invalid_json"), 400);
});

test("withContractHeaders preserves status and body", async () => {
  const wrapped = withContractHeaders(Response.json({ ok: true }, { status: 201 }), "req-test-0003", 2);
  assert.equal(wrapped.status, 201);
  assert.equal(wrapped.headers.get("x-request-id"), "req-test-0003");
  assert.deepEqual(await wrapped.json(), { ok: true });
});

test("capabilities declare taxonomy, CROWN V not approved and no secret values", () => {
  const caps = buildCapabilities({}, true);
  assert.equal(caps.ecosystem, "METAVERSO TAMV");
  assert.equal(caps.federationModel.federations, 7);
  assert.match(caps.utamv.stateAccreditation, /sin RVOE/);
  assert.equal(caps.isabella.crown.sixthFactor, "V=VALIDITY");
  assert.equal(caps.isabella.crown.sixthFactorApproval, "not_approved");
  assert.equal(caps.isabella.externalInference, "not_configured");
  assert.equal(externalInferenceConfigured({ AI_GATEWAY_API_KEY: "x" }), false);
  assert.equal(externalInferenceConfigured({ AI_GATEWAY_API_KEY: "vck_" + "a".repeat(64) }), true);
  assert.equal(externalInferenceConfigured({ VERCEL_OIDC_TOKEN: "x" }), false);
  assert.doesNotMatch(JSON.stringify(caps), /AI_GATEWAY_API_KEY=/);
});

test("anti-drift: every declared surface exists as a route handler with its rate limit", () => {
  for (const surface of API_SURFACES) {
    const routePath = "app" + surface.path.replace(/\{[^}]+\}/g, (m) =>
      surface.id === "isabella.internal" ? "[...path]" : "[id]") + "/route.ts";
    assert.ok(existsSync(resolve(process.cwd(), routePath)), `${surface.id} missing ${routePath}`);
    const source = read(routePath);
    assert.match(source, new RegExp(`export (async )?function ${surface.method}\\b`), surface.id);
    if (surface.rateLimit) {
      assert.ok(source.includes(`scope: "${surface.rateLimit.scope}"`), `${surface.id} rate-limit scope drift`);
      assert.ok(source.includes(`limit: ${surface.rateLimit.limit}`), `${surface.id} rate-limit limit drift`);
    }
  }
});

test("anti-drift: OpenAPI documents search/status/capabilities and the envelope, not private ML/chat", () => {
  const spec = read("public/openapi.yaml");
  for (const path of ["/api/isabella/search:", "/api/isabella/status:", "/api/v1/capabilities:", "/api/isabella/ask:"]) {
    assert.ok(spec.includes(path), `missing ${path}`);
  }
  for (const priv of ["/api/isabella/chat:", "/api/v1/isabella/ml/predict:", "/api/v1/isabella/ml/train:"]) {
    assert.ok(!spec.includes(priv), `private route published: ${priv}`);
  }
  assert.match(spec, /not_approved/);
  assert.match(spec, /requestId:/);
  assert.match(spec, /X-Request-Id/);
});

test("isabella status is honest without corpus or external credentials", () => {
  const status = buildIsabellaStatus({ env: {}, corpus: null, corpusLoadMs: 1 });
  assert.equal(status.status, "not_ready");
  assert.equal(status.corpus.documents, null);
  assert.equal(status.externalInference, "not_configured");
  assert.equal(status.latencyMs.search, null);
  assert.equal(status.crown.sixthFactorApproval, "not_approved");
});

test("isabella status measures real local search/ask latency with citations available", () => {
  const corpus = JSON.parse(read("data/isabella/corpus.json"));
  const status = buildIsabellaStatus({ env: {}, corpus, corpusLoadMs: 1 });
  assert.equal(status.status, "ready");
  assert.ok(status.corpus.documents > 0);
  assert.ok(status.latencyMs.search >= 0 && status.latencyMs.ask >= 0);
});

test("external inference fails closed exactly without gateway credentials", async () => {
  const token = "tamv-internal-test-token-that-is-long-enough-0001";
  const request = new Request("http://localhost/api/v1/isabella/model/chat", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Hola Isabella", consent_granted: true }),
  });
  const response = await handleIsabellaRequest(request, ["model", "chat"], {
    env: { TAMV_INTERNAL_API_TOKEN: token },
    corpus: { schemaVersion: 1, documents: [] },
    governanceAuthorize: () => null,
  });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "MODEL_NOT_CONFIGURED");
});

test("chat/ask/search/ML/catch-all routes carry request-id and fail-closed rate limits", () => {
  const expectations = [
    ["app/api/isabella/chat/route.ts", /MODEL_NOT_CONFIGURED/, /scope: "isabella-chat"/],
    ["app/api/isabella/ask/route.ts", /resolveRequestId/, /scope: "isabella-ask"/],
    ["app/api/isabella/search/route.ts", /resolveRequestId/, /scope: "isabella-search"/],
    ["app/api/v1/isabella/[...path]/route.ts", /resolveRequestId/, /scope: "isabella-internal"/],
    ["app/api/v1/isabella/ml/predict/route.ts", /resolveRequestId/, /ISABELLA_ML_INFERENCE_TOKEN/],
    ["app/api/v1/isabella/ml/train/route.ts", /resolveRequestId/, /TRAINING_CONSENT_NOT_VERIFIED/],
    ["app/api/v1/isabella/ml/models/[id]/approve/route.ts", /resolveRequestId/, /PENDING_MODEL_NOT_FOUND/],
  ];
  for (const [path, a, b] of expectations) {
    const source = read(path);
    assert.match(source, a, path);
    assert.match(source, b, path);
  }
});
