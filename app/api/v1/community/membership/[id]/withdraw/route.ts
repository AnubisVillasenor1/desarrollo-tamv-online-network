import { and, eq } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { communityApplications, communityMembershipEvents } from "@/lib/db/schema"
import { canWithdrawApplication } from "@/lib/community/membership"
import { apiError, apiJson, isSameOriginRequest, readOptionalJsonBody, RequestBodyError } from "@/lib/http"
import { communityApplicationWithdrawSchema } from "@/lib/validation"
import { UUID_PATTERN } from "@/lib/validation/uuid"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-community-membership-id-withdraw-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para retirar tu solicitud.", 401)

  const { id } = await context.params
  if (!UUID_PATTERN.test(id)) return apiError("Solicitud no encontrada.", 404)

  let body: unknown
  try {
    body = await readOptionalJsonBody(request, 2_048)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = communityApplicationWithdrawSchema.safeParse(body)
  if (!parsed.success) return apiError("La nota de retiro no es válida.", 400)
  const note = parsed.data.note?.trim() || null
  const now = new Date()

  try {
    const result = await db.transaction(async (transaction) => {
      const [application] = await transaction
        .select({
          id: communityApplications.id,
          status: communityApplications.status,
        })
        .from(communityApplications)
        .where(and(eq(communityApplications.id, id), eq(communityApplications.userId, session.user.id)))
        .for("update")
        .limit(1)

      if (!application) return { error: "not_found" as const }
      if (!canWithdrawApplication(application.status)) return { error: "invalid_transition" as const }

      await transaction.update(communityApplications).set({
        status: "withdrawn",
        updatedAt: now,
      }).where(eq(communityApplications.id, id))

      await transaction.insert(communityMembershipEvents).values({
        id: crypto.randomUUID(),
        applicationId: application.id,
        actorUserId: session.user.id,
        action: "withdrawn",
        fromStatus: application.status,
        toStatus: "withdrawn",
        note,
        createdAt: now,
      })

      return { status: "withdrawn" as const }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("Solicitud no encontrada.", 404)
      return apiError("Esta solicitud ya no puede retirarse.", 409)
    }

    return apiJson({ status: result.status })
  } catch (error) {
    console.error("Community membership withdraw failed", error instanceof Error ? error.message : "unknown error")
    return apiError("No fue posible retirar la solicitud. Inténtalo más tarde.", 503)
  }
}
