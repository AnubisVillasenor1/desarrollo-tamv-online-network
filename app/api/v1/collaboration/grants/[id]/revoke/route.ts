import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationGrants } from "@/lib/db/schema"
import { canAdministerProject, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { grantRevocationSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-grants-id-revoke-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  const { id } = await context.params
  let body: unknown
  try {
    body = await readJsonBody(request, 8_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = grantRevocationSchema.safeParse(body)
  if (!parsed.success) return apiError("Explica el motivo de la revocación.", 400)

  try {
    const result = await db.transaction(async (transaction) => {
      const [grant] = await transaction.select().from(collaborationGrants).where(eq(collaborationGrants.id, id)).for("update").limit(1)
      if (!grant) return { error: "not_found" as const }
      const canManage = await canAdministerProject({
        userId: principal.user.id,
        projectId: grant.projectId,
        appRole: principal.appRole,
        transaction,
      })
      if (!canManage) return { error: "forbidden" as const }
      if (grant.status === "revoked") return { error: "already_revoked" as const }
      const revokedAt = new Date()
      const [updated] = await transaction.update(collaborationGrants).set({
        status: "revoked",
        revokedBy: principal.user.id,
        revokedAt,
        revocationReason: parsed.data.reason,
      }).where(eq(collaborationGrants.id, id)).returning()
      await appendCollaborationEvent(transaction, {
        projectId: grant.projectId,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "collaborator.access.revoked",
        subjectRef: grant.id,
        metadata: { collaboratorId: grant.collaboratorId, role: grant.role, reason: parsed.data.reason },
      })
      return { grant: updated }
    })
    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la concesión.", 404)
      if (result.error === "forbidden") return apiError("No administras este proyecto.", 403)
      return apiError("La concesión ya estaba revocada.", 409)
    }
    return apiJson({ revoked: true, grantId: result.grant.id, revokedAtUtc: result.grant.revokedAt?.toISOString() })
  } catch {
    return apiError("No se pudo revocar la concesión.", 503)
  }
}
