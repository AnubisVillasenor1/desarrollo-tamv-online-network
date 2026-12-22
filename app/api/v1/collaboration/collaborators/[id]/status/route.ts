import { and, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationGrants, collaborators } from "@/lib/db/schema"
import { requireCollaboratorRequest } from "@/lib/collaboration/access"
import { isCurrentCla } from "@/lib/collaboration/cla"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody } from "@/lib/http"
import { collaboratorStatusSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-collaborators-id-status-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (principal.appRole !== "admin") return apiError("Solo la administración global puede cambiar el estado de colaboradores.", 403)
  if (principal.collaborator.status !== "active" || !isCurrentCla(principal.collaborator.claVersion ?? "", principal.collaborator.claSha512 ?? "")) {
    return apiError("Tu identidad administrativa no está activa o no tiene el CLA vigente.", 403)
  }

  const { id } = await context.params
  let body: unknown
  try {
    body = await readJsonBody(request, 8_000)
  } catch {
    return apiError("No se pudo leer la solicitud.", 400)
  }
  const parsed = collaboratorStatusSchema.safeParse(body)
  if (!parsed.success) return apiError("Estado o motivo de baja no válido.", 400)

  try {
    const result = await db.transaction(async (transaction) => {
      const [target] = await transaction.select().from(collaborators).where(eq(collaborators.id, id)).for("update").limit(1)
      if (!target) return { error: "not_found" as const }
      if (target.id === principal.user.id && target.status === "active" && parsed.data.status !== "active") {
        return { error: "self_offboarding" as const }
      }
      if (target.status === parsed.data.status) return { error: "unchanged" as const, status: target.status }
      const [updated] = await transaction.update(collaborators).set({
        status: parsed.data.status,
        updatedAt: new Date(),
      }).where(eq(collaborators.id, id)).returning()
      let revokedGrantCount = 0
      if (parsed.data.status !== "active") {
        const revoked = await transaction.update(collaborationGrants).set({
          status: "revoked",
          revokedBy: principal.user.id,
          revokedAt: new Date(),
          revocationReason: `Baja de colaborador: ${parsed.data.reason}`,
        }).where(andActiveGrants(id)).returning({ id: collaborationGrants.id, projectId: collaborationGrants.projectId })
        for (const grant of revoked) {
          await appendCollaborationEvent(transaction, {
            projectId: grant.projectId,
            actorUserId: principal.user.id,
            actorRef: `user:${principal.user.id}`,
            action: "collaborator.access.revoked",
            subjectRef: grant.id,
            metadata: { collaboratorId: id, reason: parsed.data.reason, automaticOffboarding: true },
          })
        }
        revokedGrantCount = revoked.length
      }
      await appendCollaborationEvent(transaction, {
        streamKey: "global:collaborators",
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "collaborator.status_changed",
        subjectRef: target.did,
        metadata: {
          collaboratorId: id,
          previousStatus: target.status,
          nextStatus: parsed.data.status,
          reason: parsed.data.reason,
          revokedGrantCount,
        },
      })
      return { status: updated.status, revokedGrantCount }
    })
    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró el colaborador.", 404)
      if (result.error === "self_offboarding") return apiError("La administración no puede darse de baja a sí misma.", 409)
      return apiJson({ unchanged: true, status: result.status })
    }
    return apiJson(result)
  } catch {
    return apiError("No se pudo actualizar el estado del colaborador.", 503)
  }
}

function andActiveGrants(collaboratorId: string) {
  return and(eq(collaborationGrants.collaboratorId, collaboratorId), eq(collaborationGrants.status, "active"))
}
