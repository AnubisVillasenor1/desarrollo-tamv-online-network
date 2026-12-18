import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import test from "node:test"

import { createPkceVerifier, hashLinkState } from "../lib/collaboration/pkce.ts"
import {
  buildOrcidAuthorizationUrl,
  createOrcidOAuthAttempt,
  exchangeOrcidCode,
  hashOrcidOAuthState,
  ORCID_OAUTH_SCOPE,
  ORCID_OAUTH_STATE_TTL_MS,
  ORCID_PKCE_COOKIE,
  ORCID_PKCE_METHOD,
  parseOrcidTokenResponse,
  revokeOrcidToken,
} from "../lib/orcid/oauth.ts"
import {
  decryptOrcidToken,
  encryptOrcidToken,
  isOrcidTokenEnvelope,
  loadOrcidTokenEncryptionKey,
  parseOrcidTokenEncryptionKey,
} from "../lib/orcid/token-crypto.ts"

const ORCID = "0000-0002-1825-0097"
const OTHER_ORCID = "0000-0002-1694-233X"
const USER_ID = "user_01"
const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8")

function keyHex(byte = "11") {
  return byte.repeat(32)
}

function config(overrides = {}) {
  return {
    clientId: "APP-0123456789ABCDEF",
    clientSecret: "test-only-secret-0123456789",
    redirectUri: "https://example.test/api/v1/orcid/oauth/callback",
    authorizeUrl: "https://orcid.org/oauth/authorize",
    tokenUrl: "https://orcid.org/oauth/token",
    revokeUrl: "https://orcid.org/oauth/revoke",
    publicApiBaseUrl: "https://pub.orcid.org/v3.0",
    memberApiBaseUrl: "https://api.orcid.org/v3.0",
    scopes: ["/authenticate"],
    ...overrides,
  }
}

function tokenPayload(overrides = {}) {
  return {
    access_token: "89f0181c-168b-4d7d-831c-1fdda2d7bbbb",
    token_type: "bearer",
    refresh_token: "69e883f6-d84e-4ae6-87f5-ef0044e3e9a7",
    expires_in: 631138518,
    scope: "/authenticate",
    orcid: ORCID,
    name: "Nombre público que no se conserva",
    ...overrides,
  }
}

test("ORCID: la clave de cifrado exige exactamente 32 bytes en formatos documentados", () => {
  assert.equal(parseOrcidTokenEncryptionKey(undefined), null)
  assert.equal(parseOrcidTokenEncryptionKey(""), null)
  assert.equal(parseOrcidTokenEncryptionKey("short"), null)
  assert.equal(parseOrcidTokenEncryptionKey("11".repeat(31)), null)

  assert.equal(parseOrcidTokenEncryptionKey(keyHex())?.length, 32)
  assert.equal(parseOrcidTokenEncryptionKey(Buffer.alloc(32, 7).toString("base64url"))?.length, 32)
  assert.equal(parseOrcidTokenEncryptionKey(Buffer.alloc(32, 7).toString("base64"))?.length, 32)

  assert.deepEqual(loadOrcidTokenEncryptionKey({}), { ok: false, reason: "not_configured" })
  assert.deepEqual(loadOrcidTokenEncryptionKey({ ORCID_TOKEN_ENCRYPTION_KEY: "bad" }), {
    ok: false,
    reason: "invalid_key",
  })
  const loaded = loadOrcidTokenEncryptionKey({ ORCID_TOKEN_ENCRYPTION_KEY: keyHex() })
  assert.equal(loaded.ok, true)
  assert.equal(loaded.key.length, 32)
})

test("ORCID: AES-256-GCM ata el ciphertext al usuario y al ORCID", () => {
  const key = Buffer.from(keyHex(), "hex")
  const context = { userId: USER_ID, orcid: ORCID }
  const token = "89f0181c-168b-4d7d-831c-1fdda2d7bbbb"
  const first = encryptOrcidToken(token, key, context)
  const second = encryptOrcidToken(token, key, context)

  assert.equal(first.startsWith("v1."), true)
  assert.equal(isOrcidTokenEnvelope(first), true)
  assert.equal(first.includes(token), false)
  assert.notEqual(first, second, "un IV nuevo por operación debe cambiar el sobre")
  assert.equal(decryptOrcidToken(first, key, context), token)
  assert.equal(decryptOrcidToken(first, key, { userId: "user_02", orcid: ORCID }), null)
  assert.equal(decryptOrcidToken(first, key, { userId: USER_ID, orcid: OTHER_ORCID }), null)
  assert.equal(decryptOrcidToken(first, Buffer.alloc(32, 9), context), null)

  const tampered = `${first.slice(0, -1)}${first.endsWith("A") ? "B" : "A"}`
  assert.equal(decryptOrcidToken(tampered, key, context), null)
  assert.equal(decryptOrcidToken("v1.not-a-real-envelope", key, context), null)
  assert.throws(() => encryptOrcidToken("short", key, context), /orcid_token_invalid/)
  assert.throws(() => encryptOrcidToken(token, Buffer.alloc(16), context), /orcid_token_key_invalid/)
})

test("ORCID: el state vence en 10 minutos y se separa del dominio de GitHub", () => {
  const now = Date.UTC(2026, 11, 2, 12, 0, 0)
  const attempt = createOrcidOAuthAttempt(now)

  assert.equal(attempt.state.length, 43)
  assert.equal(attempt.codeVerifier.length, 43)
  assert.equal(attempt.codeChallenge.length, 43)
  assert.equal(attempt.stateHash.length, 64)
  assert.equal(attempt.expiresAt.getTime(), now + ORCID_OAUTH_STATE_TTL_MS)
  assert.equal(ORCID_OAUTH_STATE_TTL_MS, 10 * 60 * 1000)
  assert.notEqual(createOrcidOAuthAttempt(now).state, attempt.state)

  assert.equal(hashOrcidOAuthState(attempt.state, attempt.codeVerifier), attempt.stateHash)
  assert.notEqual(hashOrcidOAuthState(attempt.state, createPkceVerifier()), attempt.stateHash)
  assert.notEqual(
    hashOrcidOAuthState(attempt.state, attempt.codeVerifier),
    hashLinkState(attempt.state, attempt.codeVerifier),
  )
  assert.throws(() => hashOrcidOAuthState("bad", attempt.codeVerifier), /orcid_oauth_state_invalid/)
})

test("ORCID: la URL de autorización incluye state y PKCE sin filtrar el secreto", () => {
  const attempt = createOrcidOAuthAttempt()
  const value = buildOrcidAuthorizationUrl(config(), attempt.state, attempt.codeChallenge)
  const url = new URL(value)

  assert.equal(url.origin, "https://orcid.org")
  assert.equal(url.pathname, "/oauth/authorize")
  assert.equal(url.searchParams.get("client_id"), "APP-0123456789ABCDEF")
  assert.equal(url.searchParams.get("response_type"), "code")
  assert.equal(url.searchParams.get("scope"), ORCID_OAUTH_SCOPE)
  assert.equal(url.searchParams.get("redirect_uri"), config().redirectUri)
  assert.equal(url.searchParams.get("state"), attempt.state)
  assert.equal(url.searchParams.get("code_challenge"), attempt.codeChallenge)
  assert.equal(url.searchParams.get("code_challenge_method"), ORCID_PKCE_METHOD)
  assert.equal(url.searchParams.get("client_secret"), null)
  assert.equal(value.includes(config().clientSecret), false)
  assert.throws(() => buildOrcidAuthorizationUrl(config(), "bad", attempt.codeChallenge), /orcid_oauth_state_invalid/)
})

test("ORCID: la respuesta del token se valida antes de guardarse", () => {
  const now = Date.UTC(2026, 11, 2, 12, 0, 0)
  const parsed = parseOrcidTokenResponse(tokenPayload({ orcid: `https://orcid.org/${ORCID}` }), now)

  assert.equal(parsed.orcid, ORCID)
  assert.equal(parsed.tokenType, "bearer")
  assert.equal(parsed.scope, "/authenticate")
  assert.equal(parsed.refreshToken, "69e883f6-d84e-4ae6-87f5-ef0044e3e9a7")
  assert.equal(parsed.expiresAt.getTime(), now + 631138518 * 1000)

  for (const payload of [
    tokenPayload({ orcid: "0000-0000-0000-0000" }),
    tokenPayload({ orcid: "" }),
    tokenPayload({ token_type: "mac" }),
    tokenPayload({ error: "invalid_grant" }),
    tokenPayload({ access_token: "short" }),
    tokenPayload({ expires_in: 0 }),
    tokenPayload({ scope: "  " }),
  ]) {
    assert.throws(() => parseOrcidTokenResponse(payload, now), /orcid_oauth_exchange_failed/)
  }
})

test("ORCID: el canje envía el verificador por cuerpo y no por URL", async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    return new Response(JSON.stringify(tokenPayload()), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  }
  const attempt = createOrcidOAuthAttempt()
  const tokens = await exchangeOrcidCode(config(), "abc123", attempt.codeVerifier, { fetchImpl })

  assert.equal(tokens.orcid, ORCID)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, "https://orcid.org/oauth/token")
  assert.equal(String(calls[0].options.body).includes(`code_verifier=${attempt.codeVerifier}`), true)
  assert.equal(String(calls[0].options.body).includes("grant_type=authorization_code"), true)
  assert.equal(String(calls[0].options.body).includes("redirect_uri="), true)
  assert.equal(calls[0].url.includes("client_secret"), false)

  await assert.rejects(
    () => exchangeOrcidCode(config(), "abc123", attempt.codeVerifier, {
      fetchImpl: async () => new Response("{}", { status: 400 }),
    }),
    /orcid_oauth_exchange_failed/,
  )
  await assert.rejects(
    () => exchangeOrcidCode(config(), "bad", attempt.codeVerifier, { fetchImpl }),
    /orcid_oauth_code_invalid/,
  )
})

test("ORCID: la revocación remota falla cerrada y no expone el token", async () => {
  const calls = []
  const token = tokenPayload().access_token
  const ok = await revokeOrcidToken(config(), token, {
    fetchImpl: async (url, options) => {
      calls.push({ url, options })
      return new Response(null, { status: 200 })
    },
  })
  assert.equal(ok, true)
  assert.equal(calls[0].url, "https://orcid.org/oauth/revoke")
  assert.equal(String(calls[0].options.body).includes(`token=${token}`), true)
  assert.equal(calls[0].url.includes(token), false)

  assert.equal(await revokeOrcidToken(config(), token, {
    fetchImpl: async () => new Response(null, { status: 400 }),
  }), false)
  assert.equal(await revokeOrcidToken(config(), token, {
    fetchImpl: async () => { throw new Error("network down") },
  }), false)
  assert.equal(await revokeOrcidToken(config(), "short"), false)
})

test("ORCID: las rutas no devuelven tokens ni el verificador", () => {
  const start = read("app/api/v1/orcid/oauth/start/route.ts")
  const callback = read("app/api/v1/orcid/oauth/callback/route.ts")
  const connection = read("app/api/v1/orcid/connection/route.ts")
  const disconnect = read("app/api/v1/orcid/disconnect/route.ts")
  const service = read("lib/orcid/service.ts")
  const store = read("lib/orcid/store.ts")

  assert.match(start, /session\.user\.emailVerified/)
  assert.match(callback, /session\.user\.emailVerified/)
  assert.match(start, /name: ORCID_PKCE_COOKIE/)
  assert.match(start, /httpOnly: true/)
  assert.match(start, /sameSite: "lax"/)
  assert.doesNotMatch(start, /apiJson\([^)]*codeVerifier/s)
  assert.match(callback, /cookieStore\.get\(ORCID_PKCE_COOKIE\)/)
  assert.match(callback, /cookieStore\.delete\(ORCID_PKCE_COOKIE\)/)
  assert.match(callback, /codeVerifier,/)
  assert.match(connection, /getOrcidConnectionView/)
  assert.match(disconnect, /disconnectOrcidAccount/)
  assert.match(service, /decryptOrcidToken/)
  assert.match(service, /revokeOrcidToken/)
  assert.match(service, /revokeOrcidConnection/)
  assert.doesNotMatch(service, /verificationStatus/)
  assert.match(store, /encryptOrcidToken/)
  assert.match(store, /id: randomUUID\(\)/)
  assert.doesNotMatch(store, /onConflictDoUpdate/)
  assert.doesNotMatch(`${start}${callback}${connection}${disconnect}${service}${store}`, /console\.(log|info|warn|error)/)

  const migration = read("migrations/0016_orcid_oauth.sql")
  assert.match(migration, /id text PRIMARY KEY/)
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS orcid_connections_active_user_uq/)
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS orcid_connections_active_orcid_uq/)
  assert.match(migration, /WHERE status = 'active'/)
  assert.match(migration, /access_token_ciphertext IS NOT NULL/)
  assert.match(migration, /status = 'revoked'\) = \(revoked_at IS NOT NULL\)/)
})

test("ORCID: el callback no usa el código ni el verificador en la redirección", () => {
  const callback = read("app/api/v1/orcid/oauth/callback/route.ts")
  assert.match(callback, /destination\.searchParams\.set\("orcid", outcome\)/)
  assert.doesNotMatch(callback, /searchParams\.set\("code"/)
  assert.doesNotMatch(callback, /searchParams\.set\("state"/)
  assert.doesNotMatch(callback, /searchParams\.set\("code_verifier"/)
})

test("ORCID: callback redirects use configured site origins, never the request Host", () => {
  const callback = read("app/api/v1/orcid/oauth/callback/route.ts")
  assert.match(callback, /getSiteOrigin\(\)/)
  assert.match(callback, /OFFICIAL_SITE_ORIGIN/)
  assert.doesNotMatch(callback, /new URL\(request\.url\)\.origin/)
})
