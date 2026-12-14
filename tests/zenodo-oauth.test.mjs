import test from "node:test"
import assert from "node:assert/strict"
import { randomBytes } from "node:crypto"
import {
  buildZenodoAuthorizationUrl,
  createZenodoOAuthAttempt,
  hashZenodoOAuthState,
  isZenodoOAuthState,
  parseZenodoTokenResponse,
  requestZenodoToken,
} from "../lib/zenodo/oauth.ts"
import { loadZenodoConfig } from "../lib/zenodo/config.ts"
import { decryptZenodoToken, encryptZenodoToken, loadZenodoTokenEncryptionKey } from "../lib/zenodo/token-crypto.ts"

const callback = "https://tamv.example/api/v1/zenodo/oauth/callback"
const config = {
  environment: "production",
  clientId: "client-id",
  clientSecret: "client-secret-value",
  redirectUri: callback,
  authorizeUrl: "https://zenodo.org/oauth/authorize",
  tokenUrl: "https://zenodo.org/oauth/token",
  scopes: ["deposit:write"],
}

function tokenResponse(overrides = {}) {
  return {
    access_token: "access-token-value-123",
    refresh_token: "refresh-token-value-123",
    token_type: "Bearer",
    scope: "deposit:write",
    expires_in: 3600,
    ...overrides,
  }
}

test("OAuth state is random, canonical, and hashed before persistence", () => {
  const attempt = createZenodoOAuthAttempt(1000)
  assert.equal(isZenodoOAuthState(attempt.state), true)
  assert.match(attempt.stateHash, /^[a-f0-9]{64}$/u)
  assert.equal(attempt.stateHash, hashZenodoOAuthState(attempt.state))
  assert.equal(attempt.expiresAt.getTime(), 1000 + 10 * 60 * 1000)
  assert.throws(() => hashZenodoOAuthState("short"), /zenodo_oauth_state_invalid/u)
})

test("authorization URL uses the fixed provider origin, requested minimum scope, and callback", () => {
  const state = createZenodoOAuthAttempt().state
  const url = new URL(buildZenodoAuthorizationUrl(config, state))
  assert.equal(url.origin, "https://zenodo.org")
  assert.equal(url.pathname, "/oauth/authorize")
  assert.equal(url.searchParams.get("response_type"), "code")
  assert.equal(url.searchParams.get("redirect_uri"), callback)
  assert.equal(url.searchParams.get("scope"), "deposit:write")
  assert.equal(url.searchParams.get("state"), state)
})

test("config rejects incomplete or non-callback redirect configuration", () => {
  assert.deepEqual(loadZenodoConfig({ ZENODO_CLIENT_ID: "id" }), { ok: false, reason: "invalid_config" })
  const base = { ZENODO_CLIENT_ID: "id", ZENODO_CLIENT_SECRET: "secret-value", ZENODO_REDIRECT_URI: callback }
  assert.equal(loadZenodoConfig(base).ok, true)
  assert.deepEqual(loadZenodoConfig({ ...base, ZENODO_REDIRECT_URI: "https://tamv.example/redirect" }), { ok: false, reason: "invalid_config" })
  assert.deepEqual(loadZenodoConfig({ ...base, ZENODO_REDIRECT_URI: "http://tamv.example/api/v1/zenodo/oauth/callback" }), { ok: false, reason: "invalid_config" })
  assert.equal(loadZenodoConfig({ ...base, ZENODO_REDIRECT_URI: "http://localhost:3000/api/v1/zenodo/oauth/callback" }, { allowLoopbackRedirect: true }).ok, true)
})

test("token response rejects missing fields, non-bearer tokens, and excessive lifetimes", () => {
  assert.throws(() => parseZenodoTokenResponse(tokenResponse({ token_type: "Basic" })), /zenodo_oauth_exchange_failed/u)
  assert.throws(() => parseZenodoTokenResponse(tokenResponse({ expires_in: 0 })), /zenodo_oauth_exchange_failed/u)
  assert.throws(() => parseZenodoTokenResponse(tokenResponse({ expires_in: 3600 * 24 * 365 * 11 })), /zenodo_oauth_exchange_failed/u)
  assert.throws(() => parseZenodoTokenResponse(tokenResponse({ access_token: "short" })), /zenodo_oauth_exchange_failed/u)
})

test("authorization code exchange is form encoded and does not follow redirects", async () => {
  let requestUrl = ""
  let requestOptions
  const tokens = await requestZenodoToken(config, { grantType: "authorization_code", code: "valid-auth-code", redirectUri: callback }, {
    fetchImpl: async (url, options) => {
      requestUrl = String(url)
      requestOptions = options
      return Response.json(tokenResponse())
    },
    now: 10_000,
  })
  assert.equal(requestUrl, config.tokenUrl)
  assert.equal(requestOptions.method, "POST")
  assert.equal(requestOptions.redirect, "error")
  assert.match(requestOptions.headers["Content-Type"], /x-www-form-urlencoded/u)
  assert.equal(new URLSearchParams(requestOptions.body).get("grant_type"), "authorization_code")
  assert.equal(tokens.expiresAt.getTime(), 3_610_000)
  assert.equal(tokens.scope, "deposit:write")
})

test("OAuth scope defaults to the exact request when the token response omits scope", () => {
  const tokens = parseZenodoTokenResponse(tokenResponse({ scope: undefined }), 1000, "deposit:write")
  assert.equal(tokens.scope, "deposit:write")
})

test("token encryption authenticates both ciphertext and its user/account context", () => {
  const key = randomBytes(32)
  const token = "access-token-value-123"
  const connectionId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d"
  const encrypted = encryptZenodoToken(token, key, "user_123", connectionId)
  assert.notEqual(encrypted, token)
  assert.equal(decryptZenodoToken(encrypted, key, "user_123", connectionId), token)
  assert.equal(decryptZenodoToken(encrypted, key, "other-user", connectionId), null)
  assert.equal(decryptZenodoToken(encrypted, key, "user_123", "b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d"), null)
  assert.equal(decryptZenodoToken(encrypted.slice(0, -1) + "x", key, "user_123", connectionId), null)
})

test("encryption keys accept canonical hex and base64url only", () => {
  const key = randomBytes(32)
  assert.equal(loadZenodoTokenEncryptionKey({ ZENODO_TOKEN_ENCRYPTION_KEY: key.toString("hex") }).ok, true)
  assert.equal(loadZenodoTokenEncryptionKey({ ZENODO_TOKEN_ENCRYPTION_KEY: key.toString("base64url") }).ok, true)
  assert.deepEqual(loadZenodoTokenEncryptionKey({ ZENODO_TOKEN_ENCRYPTION_KEY: "bad" }), { ok: false, reason: "invalid_key" })
})
