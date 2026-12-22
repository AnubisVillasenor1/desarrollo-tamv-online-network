import { and, desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationEvents, collaborationProjects } from "@/lib/db/schema"
import { canAdministerProject, hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import {
  canWriteContribution,
  getContributionReviews,
  hasVerifiedProductionPromotion,
  serializeContribution,
} from "@/lib/collaboration/contributions"
import { canTransitionContribution, type ContributionState, type WorkflowReview } from "@/lib/collaboration/workflow"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { contributionTransitionSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-contributions-id-transitions-post", limit: 30, windowMs: 60_000 });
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
  const parsed = contributionTransitionSchema.safeParse(body)
  if (!parsed.success) return apiError("El estado de destino no es válido.", 400)
  const toState = parsed.data.toState as ContributionState

  try {
    const result = await db.transaction(async (transaction) => {
      const [contribution] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, id))
        .for("update")
        .limit(1)
      if (!contribution) return { error: "not_found" as const }
      const [project] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, contribution.projectId))
        .limit(1)
      if (!project || project.status === "paused") return { error: "project_paused" as const }
      if (!project.securityReviewRequired || !project.tjgScanRequired || !contribution.securityReviewRequired) {
        return { error: "mandatory_review_disabled" as const }
      }

      const administrative = ["authorization", "migration", "closed"].includes(toState)
      if (administrative) {
        if (!await canAdministerProject({ userId: principal.user.id, projectId: contribution.projectId, appRole: principal.appRole, transaction })) {
          return { error: "forbidden" as const }
        }
      } else if (toState === "rejected") {
        const isProposer = contribution.proposerId === principal.user.id
          && await hasActiveCollaboratorIdentity(principal.user.id, transaction)
          && await canWriteContribution({ userId: principal.user.id, appRole: principal.appRole, contribution, transaction })
        const isAdmin = await canAdministerProject({ userId: principal.user.id, projectId: contribution.projectId, appRole: principal.appRole, transaction })
        if (!isProposer && !isAdmin) return { error: "forbidden" as const }
      } else if (!await canWriteContribution({ userId: principal.user.id, appRole: principal.appRole, contribution, transaction })) {
        return { error: "forbidden" as const }
      }

      const reviews = await getContributionReviews(contribution.id, transaction)
      const workflowReviews: WorkflowReview[] = reviews.map((review) => ({
        kind: review.kind,
        outcome: review.outcome as WorkflowReview["outcome"],
        reviewerId: review.reviewerId,
        revision: review.revision,
        conflictOfInterest: review.conflictOfInterest,
      }))
      const productionVerified = toState === "closed"
        ? await hasVerifiedProductionPromotion(contribution, transaction)
        : false
      const decision = canTransitionContribution({
        contribution: {
          state: contribution.state,
          revision: contribution.revision,
          scanStatus: contribution.scanStatus,
          scanEvidenceSha256: contribution.scanEvidenceSha256,
          externalCode: contribution.externalCode,
          proposerId: contribution.proposerId,
          stagingPrNumber: contribution.stagingPrNumber,
          headSha: contribution.headSha,
          baseSha: contribution.baseSha,
        },
        toState,
        reviews: workflowReviews,
        productionVerified,
      })
      if (!decision.allowed) return { error: decision.reason }

      if (toState === "migration") {
        const [mergeEvent] = await transaction.select().from(collaborationEvents)
          .where(and(
            eq(collaborationEvents.contributionId, contribution.id),
            eq(collaborationEvents.action, "external_contribution.merged"),
            eq(collaborationEvents.outcome, "success"),
          ))
          .orderBy(desc(collaborationEvents.sequence))
          .limit(1)
        if (!mergeEvent) return { error: "merge_requerido" as const }
        if (mergeEvent.metadata.headSha !== contribution.headSha
          || mergeEvent.metadata.baseSha !== contribution.baseSha
          || mergeEvent.metadata.revision !== contribution.revision
          || mergeEvent.metadata.scanEvidenceSha256 !== contribution.scanEvidenceSha256) {
          return { error: "merge_evidence_stale" as const }
        }
      }

      const revision = contribution.state === "review" && toState === "development"
        ? contribution.revision + 1
        : contribution.revision
      const resetScan = contribution.state === "review" && toState === "development"
      const now = new Date()
      const [updated] = await transaction.update(collaborationContributions).set({
        state: toState,
        revision,
        scanStatus: resetScan ? "pending" : contribution.scanStatus,
        scanEvidenceSha256: resetScan ? null : contribution.scanEvidenceSha256,
        scanResult: resetScan ? null : contribution.scanResult,
        closedAt: toState === "closed" || toState === "rejected" ? now : null,
        updatedAt: now,
      }).where(eq(collaborationContributions.id, id)).returning()
      await appendCollaborationEvent(transaction, {
        projectId: contribution.projectId,
        contributionId: contribution.id,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "contribution.state_changed",
        subjectRef: contribution.id,
        metadata: {
          fromState: contribution.state,
          toState,
          previousRevision: contribution.revision,
          revision,
          headSha: contribution.headSha,
          baseSha: contribution.baseSha,
          feedback: parsed.data.feedback ?? null,
          productionVerified,
        },
      })
      return { contribution: updated }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la contribución.", 404)
      if (result.error === "forbidden") return apiError("No tienes autorización para esta transición.", 403)
      if (result.error === "project_paused") return apiError("El proyecto está en pausa.", 409)
      if (result.error === "mandatory_review_disabled") return apiError("La política obligatoria de revisión o escaneo está deshabilitada.", 409)
      if (result.error === "escaneo_requerido") return apiError("Se requiere un escaneo aprobado.", 409)
      if (result.error === "evidencia_git_requerida") return apiError("Se requiere evidencia del escaneo vinculada al head SHA.", 409)
      if (result.error === "pull_request_requerido") return apiError("Se requiere un pull request de staging vinculado.", 409)
      if (result.error === "revisiones_incompletas") return apiError("Faltan revisiones obligatorias de la revisión actual.", 409)
      if (result.error === "revision_independiente_requerida") return apiError("Se requieren al menos dos revisores independientes.", 409)
      if (result.error === "promocion_produccion_verificada_requerida") return apiError("Se requiere una promoción de producción verificada.", 409)
      if (result.error === "merge_requerido") return apiError("Se requiere un merge de staging verificado por webhook.", 409)
      if (result.error === "merge_evidence_stale") return apiError("El merge verificado no corresponde a la revisión actual.", 409)
      return apiError("La transición no está permitida.", 409)
    }
    return apiJson({ contribution: serializeContribution(result.contribution) })
  } catch {
    return apiError("No se pudo cambiar el estado de la contribución.", 503)
  }
}
