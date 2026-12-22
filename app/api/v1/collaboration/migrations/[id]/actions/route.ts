import { and, desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationEvents, collaborationMigrations, collaborationProjects } from "@/lib/db/schema"
import { canAdministerProject, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { getContributionReviews, serializeMigration } from "@/lib/collaboration/contributions"
import { reviewGate, type WorkflowReview } from "@/lib/collaboration/workflow"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { governanceMigrationActionSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-migrations-id-actions-post", limit: 30, windowMs: 60_000 });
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
  const parsed = governanceMigrationActionSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa la acción y la evidencia de la migración.", 400)
  const input = parsed.data

  try {
    const result = await db.transaction(async (transaction) => {
      const [migration] = await transaction.select().from(collaborationMigrations)
        .where(eq(collaborationMigrations.id, id))
        .for("update")
        .limit(1)
      if (!migration) return { error: "not_found" as const }
      const [project] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, migration.projectId))
        .limit(1)
      if (!project || project.status === "paused") return { error: "project_paused" as const }
      if (!await canAdministerProject({ userId: principal.user.id, projectId: migration.projectId, appRole: principal.appRole, transaction })) {
        return { error: "forbidden" as const }
      }
      const [contribution] = migration.contributionId
        ? await transaction.select().from(collaborationContributions).where(eq(collaborationContributions.id, migration.contributionId)).for("update").limit(1)
        : [null]
      if (migration.contributionId && !contribution) return { error: "contribution_not_found" as const }
      const forwardAction = ["authorize", "applied", "verified"].includes(input.action)
      if (contribution && forwardAction) {
        if (!migration.contributionRevision
          || !migration.scanEvidenceSha256
          || !migration.headSha
          || !migration.baseSha
          || !contribution.baseSha
          || contribution.revision !== migration.contributionRevision
          || contribution.scanEvidenceSha256 !== migration.scanEvidenceSha256
          || contribution.headSha?.toLowerCase() !== migration.headSha.toLowerCase()
          || contribution.baseSha.toLowerCase() !== migration.baseSha.toLowerCase()) {
          return { error: "stale_evidence" as const }
        }
        if (contribution.scanStatus !== "passed") return { error: "scan_required" as const }
        if (!contribution.scanEvidenceSha256 || !contribution.headSha || !contribution.baseSha) return { error: "scan_required" as const }
      }

      if (contribution && forwardAction) {
        const allowedStates = migration.environment === "production" ? ["migration"] : ["authorization", "migration"]
        if (!allowedStates.includes(contribution.state)) return { error: "invalid_state" as const }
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
        if (migration.status !== "planned") return { error: "invalid_state" as const }
        if (migration.requestedBy === principal.user.id) return { error: "separation_required" as const }
        if (migration.environment === "production" && contribution?.requiresDatabaseMigration) {
          if (!contribution.scanEvidenceSha256 || !contribution.headSha || !contribution.baseSha) return { error: "stale_evidence" as const }
          const [staging] = await transaction.select().from(collaborationMigrations)
            .where(and(
              eq(collaborationMigrations.contributionId, contribution.id),
              eq(collaborationMigrations.environment, "staging"),
              eq(collaborationMigrations.status, "verified"),
              eq(collaborationMigrations.contributionRevision, contribution.revision),
              eq(collaborationMigrations.scanEvidenceSha256, contribution.scanEvidenceSha256),
              eq(collaborationMigrations.headSha, contribution.headSha),
              eq(collaborationMigrations.baseSha, contribution.baseSha),
            ))
            .limit(1)
          if (!staging) return { error: "staging_migration_required" as const }
        }
      } else if (input.action === "applied") {
        if (migration.status !== "authorized") return { error: "invalid_state" as const }
        if (migration.environment === "staging" && !input.stagingMergeSha) return { error: "merge_sha_required" as const }
        if (migration.environment === "production" && !input.productionPromotionSha) return { error: "production_sha_required" as const }
        if (migration.environment === "staging" && contribution) {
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
            || mergeSha.toLowerCase() !== input.stagingMergeSha?.toLowerCase()
            || mergeEvent.metadata.headSha !== contribution.headSha
            || mergeEvent.metadata.baseSha !== contribution.baseSha
            || mergeEvent.metadata.revision !== contribution.revision
            || mergeEvent.metadata.scanEvidenceSha256 !== contribution.scanEvidenceSha256) {
            return { error: "merge_evidence_mismatch" as const }
          }
        }
      } else if (input.action === "verified") {
        if (migration.status !== "applied" || !migration.appliedAt) return { error: "invalid_state" as const }
      } else if (input.action === "rolled_back") {
        if (!["authorized", "applied", "verified"].includes(migration.status)) return { error: "invalid_state" as const }
      } else if (input.action === "failed") {
        if (!["planned", "authorized", "applied"].includes(migration.status)) return { error: "invalid_state" as const }
      }

      const now = new Date()
      const [updated] = await transaction.update(collaborationMigrations).set({
        status: input.action === "authorize" ? "authorized" : input.action,
        authorizedBy: input.action === "authorize" ? principal.user.id : migration.authorizedBy,
        appliedBy: input.action === "applied" ? principal.user.id : migration.appliedBy,
        stagingMergeSha: input.stagingMergeSha ?? migration.stagingMergeSha,
        productionPromotionSha: input.productionPromotionSha ?? migration.productionPromotionSha,
        appliedAt: input.action === "applied" ? now : migration.appliedAt,
        verifiedAt: input.action === "verified" ? now : migration.verifiedAt,
        updatedAt: now,
      }).where(eq(collaborationMigrations.id, id)).returning()

      const action = input.action === "authorize"
        ? "migration.authorized"
        : input.action === "applied"
          ? "migration.applied"
          : input.action === "verified"
            ? "migration.verified"
            : input.action === "failed"
              ? "migration.failed"
              : "migration.rolled_back"
      await appendCollaborationEvent(transaction, {
        projectId: migration.projectId,
        contributionId: migration.contributionId,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action,
        subjectRef: migration.id,
        outcome: input.action === "failed" ? "failure" : "success",
        metadata: {
          environment: migration.environment,
          migrationName: migration.migrationName,
          sha256: migration.sha256,
          contributionRevision: contribution?.revision ?? migration.contributionRevision,
          scanEvidenceSha256: contribution?.scanEvidenceSha256 ?? migration.scanEvidenceSha256,
          headSha: contribution?.headSha ?? migration.headSha,
          baseSha: contribution?.baseSha ?? migration.baseSha,
          note: input.note,
          stagingMergeSha: updated.stagingMergeSha,
          productionPromotionSha: updated.productionPromotionSha,
        },
      })
      return { migration: updated }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la migración.", 404)
      if (result.error === "forbidden") return apiError("No administras este proyecto.", 403)
      if (result.error === "project_paused") return apiError("El proyecto está en pausa.", 409)
      if (result.error === "contribution_not_found") return apiError("No se encontró la contribución asociada.", 404)
      if (result.error === "stale_evidence") return apiError("La evidencia de la migración no corresponde a la revisión actual.", 409)
      if (result.error === "scan_required") return apiError("Se requiere un escaneo aprobado vigente.", 409)
      if (result.error === "reviews_required") return apiError("Faltan revisiones independientes vigentes.", 409)
      if (result.error === "separation_required") return apiError("La autorización debe realizarla una persona distinta de quien solicitó el plan.", 403)
      if (result.error === "staging_migration_required") return apiError("Se requiere una migración de staging verificada.", 409)
      if (result.error === "merge_sha_required") return apiError("La aplicación en staging requiere el SHA del merge.", 400)
      if (result.error === "production_sha_required") return apiError("La aplicación en producción requiere el SHA de promoción.", 400)
      if (result.error === "merge_evidence_mismatch") return apiError("El SHA no coincide con el merge verificado por webhook.", 409)
      return apiError("La acción no es válida para el estado actual de la migración.", 409)
    }
    return apiJson({
      migration: serializeMigration(result.migration),
      note: "Esta acción registra evidencia operativa; no ejecuta SQL ni modifica infraestructura.",
    })
  } catch {
    return apiError("No se pudo registrar la acción de migración.", 503)
  }
}
