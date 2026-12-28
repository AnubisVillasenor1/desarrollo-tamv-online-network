import assert from "node:assert/strict";
import test from "node:test";
import { buildCapabilities, externalInferenceConfigured } from "../lib/api/capabilities.ts";
import { buildIsabellaStatus } from "../lib/isabella/status.ts";

test("a Vercel OIDC token alone is not model-provider readiness", () => {
  const env = { VERCEL_OIDC_TOKEN: "x".repeat(512), VERCEL: "1" };
  assert.equal(externalInferenceConfigured(env), false);
  assert.equal(buildCapabilities(env, true).isabella.externalInference, "not_configured");
  const status = buildIsabellaStatus({ env, corpus: null, corpusLoadMs: 0 });
  assert.equal(status.externalInference, "not_configured");
});

test("a placeholder API key is not considered configured", () => {
  assert.equal(externalInferenceConfigured({ AI_GATEWAY_API_KEY: "replace-with-a-real-key-that-is-long-enough-123" }), false);
});

test("an explicit non-placeholder AI Gateway key is recognized without exposing its value", () => {
  const key = "vck_" + "a".repeat(64);
  assert.equal(externalInferenceConfigured({ AI_GATEWAY_API_KEY: key }), true);
  const capabilities = buildCapabilities({ AI_GATEWAY_API_KEY: key }, true);
  assert.equal(capabilities.isabella.externalInference, "configured");
  assert.equal(JSON.stringify(capabilities).includes(key), false);
});

test("Vercel OIDC requires explicit opt-in, Vercel runtime and an explicit model", () => {
  const base = {
    VERCEL_OIDC_TOKEN: "eyJ" + "x".repeat(300),
    VERCEL: "1",
    TAMV_ISABELLA_MODEL: "openai/gpt-5.4-mini",
  };
  assert.equal(externalInferenceConfigured(base), false);
  assert.equal(externalInferenceConfigured({ ...base, TAMV_ISABELLA_ALLOW_VERCEL_OIDC: "true" }), true);
  assert.equal(externalInferenceConfigured({ ...base, TAMV_ISABELLA_ALLOW_VERCEL_OIDC: "true", VERCEL: "0" }), false);
  assert.equal(externalInferenceConfigured({ ...base, TAMV_ISABELLA_ALLOW_VERCEL_OIDC: "true", TAMV_ISABELLA_MODEL: "" }), false);
});
