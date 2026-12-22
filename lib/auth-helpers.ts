import "server-only"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { user } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export type AppRole = "member" | "reviewer" | "editor" | "admin"

const OFFLINE_DATABASE_CODES = new Set(["ECONNREFUSED", "ENOTFOUND", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH"])

function isOfflineDatabase(error: unknown): boolean {
  const visited = new Set<unknown>()
  let current: unknown = error
  while (current && typeof current === "object" && !visited.has(current)) {
    visited.add(current)
    const candidate = current as { code?: string; cause?: unknown }
    if (typeof candidate.code === "string" && OFFLINE_DATABASE_CODES.has(candidate.code)) return true
    current = candidate.cause
  }
  return false
}

/**
 * Sesión para páginas. Si la autenticación o la base fallan, la visita se trata
 * como anónima: lo público sigue visible y lo protegido sigue cerrado.
 */
export async function getServerSession() {
  const requestHeaders = await headers()
  try {
    return await auth.api.getSession({ headers: requestHeaders })
  } catch (error) {
    // An unreachable database is an expected deployment state (public pages
    // render anonymously). Only unexpected auth failures deserve a log entry.
    if (!isOfflineDatabase(error)) {
      console.error("[auth] sesión no disponible:", error instanceof Error ? error.name : "unknown")
    }
    return null
  }
}

export async function getRequestSession(requestHeaders: Headers) {
  return auth.api.getSession({ headers: requestHeaders })
}

export async function getAppRole(userId: string): Promise<AppRole> {
  const [record] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1)
  return (record?.role as AppRole | undefined) ?? "member"
}

export async function requireUser(nextPath = "/portal") {
  const session = await getServerSession()
  if (!session?.user) redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`)
  return session.user
}

export async function requireModeratorPage() {
  const user = await requireUser("/portal/moderacion")
  const role = await getAppRole(user.id)
  if (!["admin", "editor", "reviewer"].includes(role)) redirect("/portal")
  return { user, role }
}

export async function requireModeratorRequest(
  requestHeaders: Headers,
  existingSession?: Awaited<ReturnType<typeof getRequestSession>>,
) {
  const session = existingSession ?? await getRequestSession(requestHeaders)
  if (!session?.user) return null
  const role = await getAppRole(session.user.id)
  if (!["admin", "editor", "reviewer"].includes(role)) return null
  return { user: session.user, role }
}
