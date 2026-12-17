import test from "node:test";
import assert from "node:assert/strict";
import { clearRedHatTokenCache, getRedHatAccessToken, parseRedHatConfig, redHatFetch } from "../lib/integrations/redhat/client.mjs";

const env = {
  REDHAT_CLIENT_ID: "test-client",
  REDHAT_CLIENT_SECRET: "test-secret-value",
  REDHAT_TOKEN_URL: "https://sso.example.test/realms/tamv/protocol/openid-connect/token",
  REDHAT_API_BASE_URL: "https://api.example.test/v1/",
  REDHAT_SCOPE: "catalog.read",
};

test("configuration fails closed when required values are absent", () => {
  assert.throws(() => parseRedHatConfig({}), /missing REDHAT_CLIENT_ID/);
});

test("configuration rejects non-HTTPS endpoints and URL credentials", () => {
  assert.throws(() => parseRedHatConfig({ ...env, REDHAT_TOKEN_URL: "http://localhost/token" }), /HTTPS/);
  assert.throws(() => parseRedHatConfig({ ...env, REDHAT_API_BASE_URL: "https://user:pass@api.example.test/v1" }), /credentials/);
});

test("client-credentials token request uses Basic auth and caches token", async () => {
  clearRedHatTokenCache();
  let calls = 0;
  const fetchImpl = async (_url, init) => {
    calls++;
    assert.equal(init.method, "POST");
    assert.match(init.headers.authorization, /^Basic /);
    assert.equal(new URLSearchParams(init.body).get("grant_type"), "client_credentials");
    return new Response(JSON.stringify({ access_token: "token-12345678", expires_in: 3600 }), { status: 200 });
  };
  assert.equal(await getRedHatAccessToken({ env, fetchImpl, now: () => 1000 }), "token-12345678");
  assert.equal(await getRedHatAccessToken({ env, fetchImpl, now: () => 2000 }), "token-12345678");
  assert.equal(calls, 1);
});

test("token endpoint failure does not expose response body", async () => {
  clearRedHatTokenCache();
  await assert.rejects(() => getRedHatAccessToken({
    env,
    fetchImpl: async () => new Response("sensitive provider detail", { status: 401 }),
  }), /HTTP 401/);
});

test("API calls are constrained to the configured base path", async () => {
  await assert.rejects(() => redHatFetch("/../admin", {}, { env, fetchImpl: async () => { throw new Error("must not fetch"); } }), /absolute path/);
  await assert.rejects(() => redHatFetch("//attacker.example", {}, { env, fetchImpl: async () => { throw new Error("must not fetch"); } }), /absolute path/);
});

test("API call attaches bearer token and uses no-store", async () => {
  clearRedHatTokenCache();
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url: String(url), init });
    if (init.method === "POST" && String(url).includes("/token")) {
      return new Response(JSON.stringify({ access_token: "token-12345678", expires_in: 3600 }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  const response = await redHatFetch("/models", { method: "GET" }, { env, fetchImpl, now: () => 1000 });
  assert.equal(response.status, 200);
  assert.equal(seen[1].url, "https://api.example.test/v1/models");
  assert.equal(seen[1].init.headers.get("authorization"), "Bearer token-12345678");
  assert.equal(seen[1].init.cache, "no-store");
});
