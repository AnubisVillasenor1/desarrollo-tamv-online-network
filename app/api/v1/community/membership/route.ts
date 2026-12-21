import { and, count, eq, gte, inArray } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { communityApplications, communityMembershipEvents, communityMemberships, user } from "@/lib/db/schema"
import { getUserCommunityState } from "@/lib/community/membership-queries"
import { COMMUNITY_MEMBERSHIP_LIMITS } from "@/lib/community/membership"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { communityApplicationSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-community-membership-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para consultar tu solicitud de comunidad.", 401)

  try {
    const state = await getUserCommunityState(session.user.id)
    return apiJson(state)
  } catch (error) {
    console.error("Community membership read failed", error instanceof Error ? error.message : "unknown error")
    return apiError("No fue posible consultar tu solicitud de comunidad.", 503)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-community-membership-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para solicitar incorporación a la comunidad.", 401)

  let body: unknown
  try {
    body = await readJsonBody(request, 16_384)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }

  const parsed = communityApplicationSchema.safeParse(body)
  if (!parsed.success) {
    return apiError(
      `Completa el nombre visible, una motivación de ${COMMUNITY_MEMBERSHIP_LIMITS.statementMin} caracteres o más y una contribución concreta.`,
      400,
    )
  }
  const input = parsed.data
  const now = new Date()

  try {
    const result = await db.transaction(async (transaction) => {
      await transaction
        .select({ id: user.id })
        .from(user)
        .where(eq(user.id, session.user.id))
        .for("update")
        .limit(1)

      const [recent] = await transaction
        .select({ total: count() })
        .from(communityApplications)
        .where(and(
          eq(communityApplications.userId, session.user.id),
          gte(communityApplications.createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000)),
        ))
      if (Number(recent?.total ?? 0) >= COMMUNITY_MEMBERSHIP_LIMITS.applicationsPerDay) {
        return { error: "rate_limited" as const }
      }

      const [liveMembership] = await transaction
        .select({ id: communityMemberships.id })
        .from(communityMemberships)
        .where(and(
          eq(communityMemberships.userId, session.user.id),
          eq(communityMemberships.track, input.track),
          inArray(communityMemberships.status, ["active", "suspended"]),
        ))
        .limit(1)
      if (liveMembership) return { error: "already_member" as const }

      const [openApplication] = await transaction
        .select({ id: communityApplications.id })
        .from(communityApplications)
        .where(and(
          eq(communityApplications.userId, session.user.id),
          eq(communityApplications.track, input.track),
          inArray(communityApplications.status, ["submitted", "under_review"]),
        ))
        .limit(1)
      if (openApplication) return { error: "already_open" as const }

      const id = crypto.randomUUID()
      const [application] = await transaction.insert(communityApplications).values({
        id,
        userId: session.user.id,
        track: input.track,
        displayName: input.displayName,
        statement: input.statement,
        contribution: input.contribution,
        links: input.links,
        publicDisplay: input.publicDisplay,
        status: "submitted",
        createdAt: now,
        updatedAt: now,
      }).returning()

      await transaction.insert(communityMembershipEvents).values({
        id: crypto.randomUUID(),
        applicationId: id,
        actorUserId: session.user.id,
        action: "submitted",
        fromStatus: null,
        toStatus: "submitted",
        note: null,
        createdAt: now,
      })

      return { application }
    })

    if ("error" in result) {
      if (result.error === "rate_limited") {
        return apiError("Puedes enviar hasta tres solicitudes cada 24 horas. Inténtalo más tarde.", 429)
      }
      if (result.error === "already_member") {
        return apiError("Ya tienes una incorporación activa en esa ruta. Revisa tu estado antes de volver a solicitar.", 409)
      }
      return apiError("Ya existe una solicitud abierta para esa ruta. Espera la decisión o retírala antes de enviar otra.", 409)
    }

    return apiJson({ application: result.application }, 201)
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return apiError("Ya existe una solicitud abierta para esa ruta.", 409)
    }
    console.error("Community membership create failed", error instanceof Error ? error.message : "unknown error")
    return apiError("No fue posible guardar la solicitud de comunidad. Inténtalo más tarde.", 503)
  }
}
