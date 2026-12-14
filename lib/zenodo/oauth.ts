import { createHash, randomBytes } from "node:crypto"
import type { ZenodoOAuthConfig } from "./config.ts"

export const ZENODO_OAUTH_STATE_TTL_MS = 10 * 60 * 1000
export const ZENODO_STATE_COOKIE = "tamv_zenodo_oauth_state"
const STATE_PATTERN = /^[A-Za-z0-9_-]{43}$/u
const CODE_PATTERN = /^[A-Za-z0-9._~-]{4,1024}$/u
const TOKEN_PATTERN = /^[A-Za-z0-9._~+/-]{8,4096}={0,2}$/u
const SCOPES_PATTERN = /^[\x20-\x7e]{1,1000}$/u
const MAX_TOKEN_LIFETIME_SECONDS = 10 * 365 * 24 * 60 * 60

type FetchImplementation = typeof fetch
export interface ZenodoFetchOptions { readonly fetchImpl?: FetchImplementation; readonly now?: number }
export interface ZenodoOAuthAttempt { readonly state: string; readonly stateHash: string; readonly expiresAt: Date }
export interface ZenodoTokenSet {
  readonly accessToken: string
  readonly refreshToken: string | null
  readonly tokenType: "bearer"
  readonly scope: string
  readonly expiresAt: Date
}

export function createZenodoOAuthAttempt(now = Date.now()): ZenodoOAuthAttempt {
  const state = randomBytes(32).toString("base64url")
  return {
    state,
    stateHash: hashZenodoOAuthState(state),
    expiresAt: new Date(now + ZENODO_OAUTH_STATE_TTL_MS),
  }
}

export function isZenodoOAuthState(value: unknown): value is string {
  return typeof value === "string" && STATE_PATTERN.test(value)
}

export function hashZenodoOAuthState(state: string): string {
  if (!isZenodoOAuthState(state)) throw new TypeError("zenodo_oauth_state_invalid")
  return createHash("sha256").update("TAMV-ZENODO-OAUTH-STATE-V1\0", "utf8").update(state, "ascii").digest("hex")
}

export function buildZenodoAuthorizationUrl(config: ZenodoOAuthConfig, state: string): string {
  if (!isZenodoOAuthState(state)) throw new TypeError("zenodo_oauth_state_invalid")
  const url = new URL(config.authorizeUrl)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("client_id", config.clientId)
  url.searchParams.set("scope", config.scopes.join(" "))
  url.searchParams.set("redirect_uri", config.redirectUri)
  url.searchParams.set("state", state)
  return url.toString()
}

export type ZenodoTokenGrant =
  | { readonly grantType: "authorization_code"; readonly code: string; readonly redirectUri: string }
  | { readonly grantType: "refresh_token"; readonly refreshToken: string }
  | { readonly grantType: "client_credentials"; readonly scope: string }

export async function requestZenodoToken(
  config: ZenodoOAuthConfig,
  grant: ZenodoTokenGrant,
  options: ZenodoFetchOptions = {},
): Promise<ZenodoTokenSet> {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: grant.grantType,
  })
  if (grant.grantType === "authorization_code") {
    if (!CODE_PATTERN.test(grant.code) || grant.redirectUri !== config.redirectUri) throw new TypeError("zenodo_oauth_grant_invalid")
    body.set("code", grant.code)
    body.set("redirect_uri", grant.redirectUri)
  } else if (grant.grantType === "refresh_token") {
    if (!TOKEN_PATTERN.test(grant.refreshToken)) throw new TypeError("zenodo_oauth_grant_invalid")
    body.set("refresh_token", grant.refreshToken)
  } else {
    const scope = grant.scope.trim().replace(/\s+/gu, " ")
    if (!scope || scope.length > 1000 || !SCOPES_PATTERN.test(scope)) throw new TypeError("zenodo_oauth_grant_invalid")
    body.set("scope", scope)
  }

  let response: Response
  try {
    response = await (options.fetchImpl ?? fetch)(config.tokenUrl, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new TypeError("zenodo_oauth_exchange_failed")
  }
  if (!response.ok) throw new TypeError("zenodo_oauth_exchange_failed")
  let payload: unknown
  try { payload = await response.json() } catch { throw new TypeError("zenodo_oauth_exchange_failed") }
  const fallbackScope = grant.grantType === "client_credentials" ? grant.scope : config.scopes.join(" ")
  return parseZenodoTokenResponse(payload, options.now ?? Date.now(), fallbackScope)
}

export function parseZenodoTokenResponse(payload: unknown, now = Date.now(), fallbackScope?: string): ZenodoTokenSet {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new TypeError("zenodo_oauth_exchange_failed")
  const record = payload as Record<string, unknown>
  const accessToken = record.access_token
  const refreshToken = record.refresh_token
  const tokenType = record.token_type
  const scope = typeof record.scope === "string" ? record.scope : fallbackScope
  const rawExpiry = record.expires_in
  const expiresIn = typeof rawExpiry === "number" ? rawExpiry
    : typeof rawExpiry === "string" && /^\d{1,10}$/u.test(rawExpiry) ? Number(rawExpiry) : NaN
  if (typeof accessToken !== "string" || !TOKEN_PATTERN.test(accessToken)
    || (refreshToken != null && (typeof refreshToken !== "string" || !TOKEN_PATTERN.test(refreshToken)))
    || typeof tokenType !== "string" || tokenType.toLowerCase() !== "bearer"
    || typeof scope !== "string" || !scope.trim() || !SCOPES_PATTERN.test(scope.trim())
    || !Number.isSafeInteger(expiresIn) || expiresIn <= 0 || expiresIn > MAX_TOKEN_LIFETIME_SECONDS) {
    throw new TypeError("zenodo_oauth_exchange_failed")
  }
  return {
    accessToken,
    refreshToken: typeof refreshToken === "string" ? refreshToken : null,
    tokenType: "bearer",
    scope: scope.trim().replace(/\s+/gu, " "),
    expiresAt: new Date(now + expiresIn * 1000),
  }
}

