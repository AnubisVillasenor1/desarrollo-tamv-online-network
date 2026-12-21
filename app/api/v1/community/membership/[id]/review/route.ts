import { eq } from "drizzle-orm"
import { requireModeratorRequest } from "@/lib/auth-helpers"
import { db } from "@/lib/db"
import { communityApplications, communityMembershipEvents, communityMemberships } from "@/lib/db/schema"
import {
  canTransitionApplication,
  reviewOutcomeToStatus,
  selfReviewForbidden,
} from "@/lib/community/membership"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { communityApplicationReviewSchema } from "@/lib/validation"
import { UUID_PATTERN } from "@/lib/validation/uuid"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-community-membership-id-review-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const moderator = await requireModeratorRequest(request.headers)
  if (!moderator) return apiError("No tienes permiso para revisar solicitudes comunitarias.", 403)

  const { id } = await context.params
  if (!UUID_PATTERN.test(id)) return apiError("Solicitud no encontrada.", 404)

  let body: unknown
  try {
    body = await readJsonBody(request, 8_192)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = communityApplicationReviewSchema.safeParse(body)
  if (!parsed.success) return apiError("Indica una decisión válida y una nota de al menos diez caracteres.", 400)
  const input = parsed.data
  const nextStatus = reviewOutcomeToStatus(input.outcome)
  const now = new Date()

  try {
    const result = await db.transaction(async (transaction) => {
      const [application] = await transaction
        .select({
          id: communityApplications.id,
          userId: communityApplications.userId,
          track: communityApplications.track,
          status: communityApplications.status,
        })
        .from(communityApplications)
        .where(eq(communityApplications.id, id))
        .for("update")
        .limit(1)

      if (!application) return { error: "not_found" as const }
      if (selfReviewForbidden(moderator.user.id, application.userId)) return { error: "self_review" as const }
      if (!canTransitionApplication(application.status, nextStatus)) return { error: "invalid_transition" as const }

      const finalDecision = nextStatus === "accepted" || nextStatus === "declined"
      await transaction.update(communityApplications).set({
        status: nextStatus,
        decisionNote: input.note,
        decidedBy: finalDecision ? moderator.user.id : null,
        decidedAt: finalDecision ? now : null,
        updatedAt: now,
      }).where(eq(communityApplications.id, id))

      let membershipId: string | null = null
      if (nextStatus === "accepted") {
        membershipId = crypto.randomUUID()
        await transaction.insert(communityMemberships).values({
          id: membershipId,
          userId: application.userId,
          applicationId: application.id,
          track: application.track,
          status: "active",
          acceptedAt: now,
          acceptedBy: moderator.user.id,
          createdAt: now,
          updatedAt: now,
        })
      }

      await transaction.insert(communityMembershipEvents).values({
        id: crypto.randomUUID(),
        applicationId: application.id,
        membershipId,
        actorUserId: moderator.user.id,
        action: input.outcome,
        fromStatus: application.status,
        toStatus: nextStatus,
        note: input.note,
        createdAt: now,
      })

      return { status: nextStatus, membershipId }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("Solicitud no encontrada.", 404)
      if (result.error === "self_review") return apiError("No puedes revisar tu propia solicitud.", 403)
      return apiError("La transición no está permitida desde el estado actual.", 409)
    }

    return apiJson({ status: result.status, membershipId: result.membershipId })
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return apiError("La persona ya tiene una incorporación activa en esa ruta.", 409)
    }
    console.error("Community membership review failed", error instanceof Error ? error.message : "unknown error")
    return apiError("No fue posible registrar la decisión. Inténtalo más tarde.", 503)
  }
}
