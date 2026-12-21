import { randomUUID } from "node:crypto"
import { and, desc, eq, inArray } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationEvents, collaborationMigrations, collaborationProjects, collaborationPromotions } from "@/lib/db/schema"
import { canAdministerProject, hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { getContributionReviews, serializePromotion } from "@/lib/collaboration/contributions"
import { reviewGate, type WorkflowReview } from "@/lib/collaboration/workflow"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { governancePromotionSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-promotions-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  const projectId = new URL(request.url).searchParams.get("projectId")?.trim() || null
  if (!projectId && principal.appRole !== "admin") return apiError("Selecciona un proyecto.", 400)
  if (projectId && !await canAdministerProject({ userId: principal.user.id, projectId, appRole: principal.appRole })) {
    return apiError("No administras este proyecto.", 403)
  }
  try {
    const rows = await db.select().from(collaborationPromotions)
      .where(projectId ? eq(collaborationPromotions.projectId, projectId) : undefined)
      .orderBy(desc(collaborationPromotions.createdAt))
      .limit(200)
    return apiJson({ promotions: rows.map(serializePromotion) })
  } catch {
    return apiError("No se pudieron consultar las promociones.", 503)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-promotions-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  let body: unknown
  try {
    body = await readJsonBody(request, 12_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = governancePromotionSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa la contribución, el artefacto y el plan de reversión.", 400)
  const input = parsed.data

  try {
    const result = await db.transaction(async (transaction) => {
      const [contribution] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, input.contributionId))
        .for("update")
        .limit(1)
      if (!contribution) return { error: "not_found" as const }
      const [project] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, contribution.projectId))
        .for("update")
        .limit(1)
      if (!project || project.status === "paused") return { error: "project_paused" as const }
      if (!await canAdministerProject({ userId: principal.user.id, projectId: contribution.projectId, appRole: principal.appRole, transaction })) {
        return { error: "forbidden" as const }
      }
      if (contribution.state !== "migration") return { error: "invalid_state" as const }
      if (contribution.scanStatus !== "passed") return { error: "scan_required" as const }
      if (!contribution.scanEvidenceSha256 || !contribution.headSha || !contribution.baseSha) return { error: "scan_required" as const }
      if (input.sourceSha256 !== contribution.scanEvidenceSha256) return { error: "source_evidence_mismatch" as const }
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
      const [mergeEvent] = await transaction.select().from(collaborationEvents)
        .where(and(
          eq(collaborationEvents.contributionId, contribution.id),
          eq(collaborationEvents.action, "external_contribution.merged"),
          eq(collaborationEvents.outcome, "success"),
        ))
        .orderBy(desc(collaborationEvents.sequence))
        .limit(1)
      const mergeSha = mergeEvent?.metadata.mergeCommitSha
      if (typeof mergeSha !== "string"
        || mergeSha.toLowerCase() !== input.stagingMergeSha.toLowerCase()
        || mergeEvent.metadata.headSha !== contribution.headSha
        || mergeEvent.metadata.baseSha !== contribution.baseSha
        || mergeEvent.metadata.revision !== contribution.revision
        || mergeEvent.metadata.scanEvidenceSha256 !== contribution.scanEvidenceSha256) {
        return { error: "merge_evidence_mismatch" as const }
      }
      if (contribution.requiresDatabaseMigration) {
        const [productionMigration] = await transaction.select().from(collaborationMigrations)
          .where(and(
            eq(collaborationMigrations.contributionId, contribution.id),
            eq(collaborationMigrations.environment, "production"),
            eq(collaborationMigrations.status, "verified"),
            eq(collaborationMigrations.contributionRevision, contribution.revision),
            eq(collaborationMigrations.scanEvidenceSha256, contribution.scanEvidenceSha256),
            eq(collaborationMigrations.headSha, contribution.headSha),
            eq(collaborationMigrations.baseSha, contribution.baseSha),
          ))
          .limit(1)
        if (!productionMigration) return { error: "production_migration_required" as const }
      }
      const [verifiedPromotion] = await transaction.select({ id: collaborationPromotions.id })
        .from(collaborationPromotions)
        .where(and(
          eq(collaborationPromotions.contributionId, contribution.id),
          eq(collaborationPromotions.status, "verified"),
        ))
        .limit(1)
      if (verifiedPromotion) return { error: "promotion_already_verified" as const }
      const activePromotions = await transaction.select().from(collaborationPromotions)
        .where(and(
          eq(collaborationPromotions.contributionId, contribution.id),
          inArray(collaborationPromotions.status, ["planned", "authorized", "promoted"]),
        ))
        .for("update")
      for (const active of activePromotions) {
        const current = active.contributionRevision === contribution.revision
          && active.scanEvidenceSha256 === contribution.scanEvidenceSha256
          && active.headSha.toLowerCase() === contribution.headSha.toLowerCase()
          && active.baseSha.toLowerCase() === contribution.baseSha.toLowerCase()
        if (current) return { error: "duplicate_promotion" as const }
        await transaction.update(collaborationPromotions).set({ status: "failed", updatedAt: new Date() })
          .where(eq(collaborationPromotions.id, active.id))
        await appendCollaborationEvent(transaction, {
          projectId: contribution.projectId,
          contributionId: contribution.id,
          actorUserId: principal.user.id,
          actorRef: `user:${principal.user.id}`,
          action: "contribution.state_changed",
          subjectRef: active.id,
          outcome: "failure",
          metadata: {
            promotionAction: "superseded",
            fromStatus: active.status,
            toStatus: "failed",
            reason: "stale_evidence",
            contributionRevision: active.contributionRevision,
            scanEvidenceSha256: active.scanEvidenceSha256,
            headSha: active.headSha,
            baseSha: active.baseSha,
          },
        })
      }
      const [promotion] = await transaction.insert(collaborationPromotions).values({
        id: randomUUID(),
        projectId: contribution.projectId,
        contributionId: contribution.id,
        contributionRevision: contribution.revision,
        scanEvidenceSha256: contribution.scanEvidenceSha256,
        headSha: contribution.headSha,
        baseSha: contribution.baseSha,
        status: "planned",
        sourceSha256: input.sourceSha256,
        stagingMergeSha: input.stagingMergeSha,
        rollbackPlan: input.rollbackPlan,
        requestedBy: principal.user.id,
      }).onConflictDoNothing().returning()
      if (!promotion) return { error: "duplicate_promotion" as const }
      return { promotion }
    })
    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la contribución.", 404)
      if (result.error === "forbidden") return apiError("No administras este proyecto.", 403)
      if (result.error === "project_paused") return apiError("El proyecto está en pausa.", 409)
      if (result.error === "invalid_state") return apiError("La contribución debe estar en migración.", 409)
      if (result.error === "scan_required") return apiError("Se requiere un escaneo aprobado.", 409)
      if (result.error === "source_evidence_mismatch") return apiError("El artefacto no corresponde a la evidencia del escaneo.", 409)
      if (result.error === "reviews_required") return apiError("Faltan revisiones independientes vigentes.", 409)
      if (result.error === "merge_evidence_mismatch") return apiError("El SHA no coincide con el merge verificado por webhook.", 409)
      if (result.error === "production_migration_required") return apiError("Se requiere una migración de producción verificada.", 409)
      if (result.error === "promotion_already_verified") return apiError("Ya existe una promoción de producción verificada.", 409)
      return apiError("Ya existe un plan de promoción para esta contribución.", 409)
    }
    return apiJson({ promotion: serializePromotion(result.promotion) }, 201)
  } catch {
    return apiError("No se pudo registrar el plan de promoción.", 503)
  }
}
