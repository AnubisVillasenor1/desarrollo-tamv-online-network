export type ZenodoEnvironment = "production" | "sandbox"

export interface ZenodoOAuthConfig {
  readonly environment: ZenodoEnvironment
  readonly clientId: string
  readonly clientSecret: string
  readonly redirectUri: string
  readonly authorizeUrl: string
  readonly tokenUrl: string
  readonly scopes: readonly string[]
}

export type ZenodoConfigResult =
  | { readonly ok: true; readonly config: ZenodoOAuthConfig }
  | { readonly ok: false; readonly reason: "not_configured" | "invalid_config" }

type Environment = Readonly<Record<string, string | undefined>>
const MAX_SCOPE_LENGTH = 1000
const DEFAULT_SCOPES = ["deposit:write"] as const

function validCredential(value: string, max: number): boolean {
  return value.length > 0 && value.length <= max && !/[\s\u0000-\u001f\u007f]/u.test(value)
}

function parseRedirectUri(raw: string, allowLoopback: boolean): string | null {
  try {
    const url = new URL(raw)
    if (url.username || url.password || url.hash || url.search || url.pathname !== "/api/v1/zenodo/oauth/callback") return null
    if (url.protocol === "https:") return url.toString()
    if (allowLoopback && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      return url.toString()
    }
    return null
  } catch {
    return null
  }
}

function parseScopes(raw: string | undefined): readonly string[] | null {
  const scopes = [...new Set((raw?.trim() || DEFAULT_SCOPES.join(" ")).split(/\s+/u))]
  if (!scopes.length || scopes.length > 8) return null
  if (scopes.some((scope) => !/^[a-z][a-z0-9:_-]{0,63}$/u.test(scope))) return null
  if (scopes.join(" ").length > MAX_SCOPE_LENGTH) return null
  return scopes
}

export function loadZenodoConfig(
  env: Environment,
  options: { readonly allowLoopbackRedirect?: boolean } = {},
): ZenodoConfigResult {
  const clientId = env.ZENODO_CLIENT_ID?.trim() ?? ""
  const clientSecret = env.ZENODO_CLIENT_SECRET?.trim() ?? ""
  const redirectRaw = env.ZENODO_REDIRECT_URI?.trim() ?? ""
  if (!clientId && !clientSecret && !redirectRaw) return { ok: false, reason: "not_configured" }
  if (!validCredential(clientId, 256) || !validCredential(clientSecret, 2048)) {
    return { ok: false, reason: "invalid_config" }
  }
  const redirectUri = parseRedirectUri(redirectRaw, options.allowLoopbackRedirect === true)
  if (!redirectUri) return { ok: false, reason: "invalid_config" }
  const environment = (env.ZENODO_ENV?.trim().toLowerCase() || "production") as ZenodoEnvironment
  if (environment !== "production" && environment !== "sandbox") return { ok: false, reason: "invalid_config" }
  const scopes = parseScopes(env.ZENODO_SCOPES)
  if (!scopes) return { ok: false, reason: "invalid_config" }
  const host = environment === "sandbox" ? "sandbox.zenodo.org" : "zenodo.org"
  const base = `https://${host}`
  return {
    ok: true,
    config: {
      environment,
      clientId,
      clientSecret,
      redirectUri,
      authorizeUrl: `${base}/oauth/authorize`,
      tokenUrl: `${base}/oauth/token`,
      scopes,
    },
  }
}
