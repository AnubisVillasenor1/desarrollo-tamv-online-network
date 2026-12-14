import "server-only"

import { randomUUID } from "node:crypto"
import { and, desc, eq, lt, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { user, zenodoConnections, zenodoOauthStates } from "@/lib/db/schema"
import { createZenodoOAuthAttempt, hashZenodoOAuthState, isZenodoOAuthState, type ZenodoTokenSet } from "./oauth.ts"
import { encryptZenodoToken } from "./token-crypto.ts"

const USER_ID_PATTERN = /^[A-Za-z0-9._:@-]{1,128}$/u
export interface ZenodoConnectionSummary {
  readonly status: "active" | "revoked"
  readonly scope: string
  readonly linkedAtUtc: string
  readonly accessTokenExpiresAtUtc: string | null
  readonly refreshTokenStored: boolean
  readonly revokedAtUtc: string | null
}

function requireUserId(userId: string): void {
  if (!USER_ID_PATTERN.test(userId)) throw new TypeError("zenodo_user_invalid")
}

function toSummary(row: {
  status: "active" | "revoked"; scope: string; linkedAt: Date
  accessTokenExpiresAt: Date | null; refreshTokenStored: boolean; revokedAt: Date | null
}): ZenodoConnectionSummary {
  return {
    status: row.status,
    scope: row.scope,
    linkedAtUtc: row.linkedAt.toISOString(),
    accessTokenExpiresAtUtc: row.accessTokenExpiresAt?.toISOString() ?? null,
    refreshTokenStored: row.refreshTokenStored,
    revokedAtUtc: row.revokedAt?.toISOString() ?? null,
  }
}

export async function createZenodoOAuthState(userId: string) {
  requireUserId(userId)
  const attempt = createZenodoOAuthAttempt()
  await db.transaction(async (transaction) => {
    await transaction.delete(zenodoOauthStates).where(lt(zenodoOauthStates.expiresAt, new Date()))
    await transaction.insert(zenodoOauthStates).values({ stateHash: attempt.stateHash, userId, expiresAt: attempt.expiresAt })
  })
  return attempt
}

export async function consumeZenodoOAuthState(state: string) {
  if (!isZenodoOAuthState(state)) return null
  const stateHash = hashZenodoOAuthState(state)
  return db.transaction(async (transaction) => {
    const [record] = await transaction.delete(zenodoOauthStates)
      .where(and(eq(zenodoOauthStates.stateHash, stateHash), sql`${zenodoOauthStates.expiresAt} > now()`))
      .returning({ userId: zenodoOauthStates.userId })
    return record ?? null
  })
}

export async function linkZenodoConnection(
  userId: string,
  tokens: ZenodoTokenSet,
  key: Buffer,
): Promise<ZenodoConnectionSummary> {
  requireUserId(userId)
  const connectionId = randomUUID()
  const accessTokenCiphertext = encryptZenodoToken(tokens.accessToken, key, userId, connectionId)
  const refreshTokenCiphertext = tokens.refreshToken
    ? encryptZenodoToken(tokens.refreshToken, key, userId, connectionId)
    : null
  const now = new Date()
  return db.transaction(async (transaction) => {
    const [account] = await transaction.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update").limit(1)
    if (!account) throw new Error("zenodo_user_not_found")
    const [row] = await transaction.insert(zenodoConnections).values({
      id: connectionId, userId, status: "active", scope: tokens.scope, accessTokenCiphertext, refreshTokenCiphertext,
      accessTokenExpiresAt: tokens.expiresAt, encryptionKeyVersion: 1, linkedAt: now,
      revokedAt: null, createdAt: now, updatedAt: now,
    }).returning({
      status: zenodoConnections.status, scope: zenodoConnections.scope, linkedAt: zenodoConnections.linkedAt,
      accessTokenExpiresAt: zenodoConnections.accessTokenExpiresAt,
      refreshTokenStored: sql<boolean>`${zenodoConnections.refreshTokenCiphertext} IS NOT NULL`,
      revokedAt: zenodoConnections.revokedAt,
    })
    if (!row) throw new Error("zenodo_connection_not_stored")
    return toSummary(row)
  })
}

export async function getZenodoConnection(userId: string): Promise<ZenodoConnectionSummary | null> {
  requireUserId(userId)
  const [row] = await db.select({
    status: zenodoConnections.status, scope: zenodoConnections.scope, linkedAt: zenodoConnections.linkedAt,
    accessTokenExpiresAt: zenodoConnections.accessTokenExpiresAt,
    refreshTokenStored: sql<boolean>`${zenodoConnections.refreshTokenCiphertext} IS NOT NULL`,
    revokedAt: zenodoConnections.revokedAt,
  }).from(zenodoConnections).where(eq(zenodoConnections.userId, userId))
    .orderBy(desc(zenodoConnections.createdAt)).limit(1)
  return row ? toSummary(row) : null
}

export async function revokeZenodoConnection(userId: string): Promise<boolean> {
  requireUserId(userId)
  const now = new Date()
  const [row] = await db.update(zenodoConnections).set({
    status: "revoked", accessTokenCiphertext: null, refreshTokenCiphertext: null,
    accessTokenExpiresAt: null, revokedAt: now, updatedAt: now,
  }).where(and(eq(zenodoConnections.userId, userId), eq(zenodoConnections.status, "active")))
    .returning({ id: zenodoConnections.id })
  return Boolean(row)
}
