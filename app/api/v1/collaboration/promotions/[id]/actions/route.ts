import { and, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationMigrations, collaborationProjects, collaborationPromotions } from "@/lib/db/schema"
import { canAdministerProject, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { getContributionReviews, serializePromotion } from "@/lib/collaboration/contributions"
import { reviewGate, type WorkflowReview } from "@/lib/collaboration/workflow"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { governancePromotionActionSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-promotions-id-actions-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  const { id } = await context.params
  let body: unknown
  try {
    body = await readJsonBody(request, 12_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = governancePromotionActionSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa la acción y la evidencia de promoción.", 400)
  const input = parsed.data

  try {
    const result = await db.transaction(async (transaction) => {
      const [promotion] = await transaction.select().from(collaborationPromotions)
        .where(eq(collaborationPromotions.id, id))
        .for("update")
        .limit(1)
      if (!promotion) return { error: "not_found" as const }
      const [project] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, promotion.projectId))
        .limit(1)
      if (!project || project.status === "paused") return { error: "project_paused" as const }
      if (!await canAdministerProject({ userId: principal.user.id, projectId: promotion.projectId, appRole: principal.appRole, transaction })) {
        return { error: "forbidden" as const }
      }
      const [contribution] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, promotion.contributionId))
        .for("update")
        .limit(1)
      if (!contribution) return { error: "contribution_not_found" as const }
      const forwardAction = ["authorize", "promoted", "verified"].includes(input.action)
      if (forwardAction) {
        if (!contribution.headSha
          || !contribution.baseSha
          || !contribution.scanEvidenceSha256
          || contribution.revision !== promotion.contributionRevision
          || contribution.scanEvidenceSha256 !== promotion.scanEvidenceSha256
          || contribution.headSha.toLowerCase() !== promotion.headSha.toLowerCase()
          || contribution.baseSha.toLowerCase() !== promotion.baseSha.toLowerCase()
          || promotion.sourceSha256 !== contribution.scanEvidenceSha256) {
          return { error: "stale_evidence" as const }
        }
        if (contribution.scanStatus !== "passed") return { error: "scan_required" as const }
      }

      if (forwardAction) {
        if (contribution.state !== "migration") return { error: "invalid_state" as const }
        const reviews = await getContributionReviews(contribution.id, transaction)
        const gate = reviewGate({
          state: contribution.state,
          revision: contribution.revision,
          scanStatus: contribution.scanStatus,
          scanEvidenceSha256: contribution.scanEvidenceSha256,
          externalCode: contribution.externalCode,
          proposerId: contribution.proposerId,
          stagingPrNumber: contribution.stagingPrNumber,
          headSha: contribution.headSha,
          baseSha: contribution.baseSha,
        }, reviews.map((review): WorkflowReview => ({
          kind: review.kind,
          outcome: review.outcome as WorkflowReview["outcome"],
          reviewerId: review.reviewerId,
          revision: review.revision,
          conflictOfInterest: review.conflictOfInterest,
        })))
        if (!gate.allowed) return { error: "reviews_required" as const }
      }

      if (input.action === "authorize") {
        if (promotion.status !== "planned") return { error: "invalid_state" as const }
        if (promotion.requestedBy === principal.user.id) return { error: "separation_required" as const }
        if (contribution.requiresDatabaseMigration) {
          const [productionMigration] = await transaction.select().from(collaborationMigrations)
            .where(and(
              eq(collaborationMigrations.contributionId, contribution.id),
              eq(collaborationMigrations.environment, "production"),
              eq(collaborationMigrations.status, "verified"),
              eq(collaborationMigrations.contributionRevision, contribution.revision),
              eq(collaborationMigrations.scanEvidenceSha256, promotion.scanEvidenceSha256),
              eq(collaborationMigrations.headSha, promotion.headSha),
              eq(collaborationMigrations.baseSha, promotion.baseSha),
            ))
            .limit(1)
          if (!productionMigration) return { error: "production_migration_required" as const }
        }
      } else if (input.action === "promoted") {
        if (promotion.status !== "authorized" || !input.productionSha) return { error: "invalid_state" as const }
      } else if (input.action === "verified") {
        if (promotion.status !== "promoted" || !promotion.promotedAt) return { error: "invalid_state" as const }
      } else if (input.action === "rolled_back") {
        if (!["authorized", "promoted", "verified"].includes(promotion.status)) return { error: "invalid_state" as const }
      } else if (input.action === "failed") {
        if (!["planned", "authorized", "promoted"].includes(promotion.status)) return { error: "invalid_state" as const }
      }

      const now = new Date()
      const [updated] = await transaction.update(collaborationPromotions).set({
        status: input.action === "authorize" ? "authorized" : input.action,
        authorizedBy: input.action === "authorize" ? principal.user.id : promotion.authorizedBy,
        promotedBy: input.action === "promoted" ? principal.user.id : promotion.promotedBy,
        verifiedBy: input.action === "verified" ? principal.user.id : promotion.verifiedBy,
        productionSha: input.productionSha ?? promotion.productionSha,
        promotedAt: input.action === "promoted" ? now : promotion.promotedAt,
        verifiedAt: input.action === "verified" ? now : promotion.verifiedAt,
        updatedAt: now,
      }).where(eq(collaborationPromotions.id, id)).returning()

      if (input.action === "verified") {
        await appendCollaborationEvent(transaction, {
          projectId: promotion.projectId,
          contributionId: promotion.contributionId,
          actorUserId: principal.user.id,
          actorRef: `user:${principal.user.id}`,
          action: "external_contribution.promoted",
          subjectRef: promotion.id,
          metadata: {
            sourceSha256: promotion.sourceSha256,
            contributionRevision: contribution.revision,
            scanEvidenceSha256: contribution.scanEvidenceSha256,
            headSha: contribution.headSha,
            baseSha: contribution.baseSha,
            stagingMergeSha: promotion.stagingMergeSha,
            productionSha: updated.productionSha,
            note: input.note,
          },
        })
      } else {
        await appendCollaborationEvent(transaction, {
          projectId: promotion.projectId,
          contributionId: promotion.contributionId,
          actorUserId: principal.user.id,
          actorRef: `user:${principal.user.id}`,
          action: "contribution.state_changed",
          subjectRef: promotion.id,
          outcome: input.action === "failed" ? "failure" : "success",
          metadata: {
            promotionAction: input.action,
            fromStatus: promotion.status,
            toStatus: updated.status,
            sourceSha256: promotion.sourceSha256,
            contributionRevision: contribution.revision,
            scanEvidenceSha256: contribution.scanEvidenceSha256,
            headSha: contribution.headSha,
            baseSha: contribution.baseSha,
            note: input.note,
            productionSha: updated.productionSha,
          },
        })
      }
      return { promotion: updated }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la promoción.", 404)
      if (result.error === "forbidden") return apiError("No administras este proyecto.", 403)
      if (result.error === "project_paused") return apiError("El proyecto está en pausa.", 409)
      if (result.error === "contribution_not_found") return apiError("No se encontró la contribución asociada.", 404)
      if (result.error === "stale_evidence") return apiError("La evidencia de la promoción no corresponde a la revisión actual.", 409)
      if (result.error === "scan_required") return apiError("Se requiere un escaneo aprobado vigente.", 409)
      if (result.error === "reviews_required") return apiError("Faltan revisiones independientes vigentes.", 409)
      if (result.error === "separation_required") return apiError("La autorización debe realizarla una persona distinta de quien solicitó el plan.", 403)
      if (result.error === "production_migration_required") return apiError("Se requiere una migración de producción verificada.", 409)
      return apiError("La acción no es válida para el estado actual de la promoción.", 409)
    }
    return apiJson({
      promotion: serializePromotion(result.promotion),
      note: "Esta acción registra evidencia operativa; no despliega ni modifica infraestructura.",
    })
  } catch {
    return apiError("No se pudo registrar la acción de promoción.", 503)
  }
}
