import "server-only"

import { loadZenodoConfig } from "./config.ts"
import { buildZenodoAuthorizationUrl, requestZenodoToken, type ZenodoTokenSet } from "./oauth.ts"
import { consumeZenodoOAuthState, createZenodoOAuthState, getZenodoConnection, linkZenodoConnection, revokeZenodoConnection, type ZenodoConnectionSummary } from "./store.ts"
import { loadZenodoTokenEncryptionKey } from "./token-crypto.ts"

export type ZenodoServiceErrorCode = "zenodo_not_configured" | "zenodo_storage_not_configured" | "zenodo_already_linked" | "zenodo_state_invalid" | "zenodo_link_failed" | "zenodo_not_linked"
export class ZenodoServiceError extends Error {
  readonly code: ZenodoServiceErrorCode
  constructor(code: ZenodoServiceErrorCode) { super(code); this.name = "ZenodoServiceError"; this.code = code }
}

function loadRuntime() {
  const config = loadZenodoConfig(process.env, { allowLoopbackRedirect: process.env.NODE_ENV === "development" })
  if (!config.ok) throw new ZenodoServiceError("zenodo_not_configured")
  const key = loadZenodoTokenEncryptionKey(process.env)
  if (!key.ok) throw new ZenodoServiceError("zenodo_storage_not_configured")
  return { config: config.config, key: key.key }
}

export async function beginZenodoLink(userId: string): Promise<{ authorizationUrl: string; state: string; expiresAt: Date }> {
  const existing = await getZenodoConnection(userId)
  if (existing?.status === "active") throw new ZenodoServiceError("zenodo_already_linked")
  const { config } = loadRuntime()
  const attempt = await createZenodoOAuthState(userId)
  return { authorizationUrl: buildZenodoAuthorizationUrl(config, attempt.state), state: attempt.state, expiresAt: attempt.expiresAt }
}

export async function completeZenodoLink(input: { userId: string; state: string; code: string }): Promise<ZenodoConnectionSummary> {
  const { config, key } = loadRuntime()
  const stateRecord = await consumeZenodoOAuthState(input.state)
  if (!stateRecord || stateRecord.userId !== input.userId) throw new ZenodoServiceError("zenodo_state_invalid")
  try {
    const tokens: ZenodoTokenSet = await requestZenodoToken(config, {
      grantType: "authorization_code", code: input.code, redirectUri: config.redirectUri,
    })
    const grantedScopes = new Set(tokens.scope.split(/\s+/u))
    if ([...grantedScopes].some((scope) => !config.scopes.includes(scope))) throw new TypeError("zenodo_scope_mismatch")
    return await linkZenodoConnection(input.userId, tokens, key)
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      throw new ZenodoServiceError("zenodo_already_linked")
    }
    throw new ZenodoServiceError("zenodo_link_failed")
  }
}

export function getZenodoConnectionView(userId: string) { return getZenodoConnection(userId) }
export async function disconnectZenodoAccount(userId: string): Promise<boolean> { return revokeZenodoConnection(userId) }
