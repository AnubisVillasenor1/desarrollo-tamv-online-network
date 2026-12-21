import { randomUUID } from "node:crypto"
import { and, desc, eq, inArray } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationMigrations, collaborationProjects } from "@/lib/db/schema"
import { canAdministerProject, hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { getContributionReviews, serializeMigration } from "@/lib/collaboration/contributions"
import { reviewGate, type WorkflowReview } from "@/lib/collaboration/workflow"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { governanceMigrationSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-migrations-get", limit: 120, windowMs: 60_000 });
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
    const rows = await db.select().from(collaborationMigrations)
      .where(projectId ? eq(collaborationMigrations.projectId, projectId) : undefined)
      .orderBy(desc(collaborationMigrations.createdAt))
      .limit(200)
    return apiJson({ migrations: rows.map(serializeMigration) })
  } catch {
    return apiError("No se pudieron consultar las migraciones.", 503)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-migrations-post", limit: 30, windowMs: 60_000 });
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
  const parsed = governanceMigrationSchema.safeParse(body)
  if (!parsed.success || !parsed.data.contributionId) return apiError("Revisa el proyecto, la contribución y el plan de migración.", 400)
  const input = parsed.data

  try {
    const migration = await db.transaction(async (transaction) => {
      const [project] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, input.projectId))
        .for("update")
        .limit(1)
      if (!project || project.status === "paused") return { error: "project_unavailable" as const }
      if (!await canAdministerProject({ userId: principal.user.id, projectId: input.projectId, appRole: principal.appRole, transaction })) {
        return { error: "forbidden" as const }
      }
      const [contribution] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, input.contributionId as string))
        .for("update")
        .limit(1)
      if (!contribution || contribution.projectId !== input.projectId) return { error: "contribution_not_found" as const }
      if (input.environment === "staging" && !["authorization", "migration"].includes(contribution.state)) {
        return { error: "invalid_state" as const }
      }
      if (input.environment === "production" && contribution.state !== "migration") return { error: "invalid_state" as const }
      if (contribution.scanStatus !== "passed") return { error: "scan_required" as const }
      if (!contribution.scanEvidenceSha256 || !contribution.headSha || !contribution.baseSha) return { error: "scan_required" as const }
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
      if (input.environment === "production" && contribution.requiresDatabaseMigration) {
        const [stagingMigration] = await transaction.select().from(collaborationMigrations)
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
        if (!stagingMigration?.stagingMergeSha) return { error: "staging_migration_required" as const }
      }
      const [activeMigration] = await transaction.select({ id: collaborationMigrations.id })
        .from(collaborationMigrations)
        .where(and(
          eq(collaborationMigrations.projectId, input.projectId),
          eq(collaborationMigrations.environment, input.environment),
          eq(collaborationMigrations.migrationName, input.migrationName),
          eq(collaborationMigrations.sha256, input.sha256),
          inArray(collaborationMigrations.status, ["planned", "authorized", "applied", "verified"]),
        ))
        .limit(1)
      if (activeMigration) return { error: "duplicate_migration" as const }
      const [created] = await transaction.insert(collaborationMigrations).values({
        id: randomUUID(),
        projectId: input.projectId,
        contributionId: contribution.id,
        contributionRevision: contribution.revision,
        scanEvidenceSha256: contribution.scanEvidenceSha256,
        headSha: contribution.headSha,
        baseSha: contribution.baseSha,
        environment: input.environment,
        status: "planned",
        migrationName: input.migrationName,
        sha256: input.sha256,
        planDigest: input.planDigest ?? null,
        rollbackPlan: input.rollbackPlan,
        requestedBy: principal.user.id,
      }).returning()
      return { migration: created }
    })
    if ("error" in migration) {
      if (migration.error === "forbidden") return apiError("No administras este proyecto.", 403)
      if (migration.error === "project_unavailable") return apiError("El proyecto no admite migraciones.", 409)
      if (migration.error === "contribution_not_found") return apiError("La contribución no pertenece al proyecto.", 404)
      if (migration.error === "invalid_state") return apiError("La contribución no está en el estado requerido para este entorno.", 409)
      if (migration.error === "scan_required") return apiError("Se requiere un escaneo aprobado.", 409)
      if (migration.error === "reviews_required") return apiError("Faltan revisiones independientes vigentes.", 409)
      if (migration.error === "duplicate_migration") return apiError("Ya existe un plan activo con la misma identidad de migración.", 409)
      return apiError("Se requiere una migración de staging verificada.", 409)
    }
    return apiJson({ migration: serializeMigration(migration.migration) }, 201)
  } catch {
    return apiError("No se pudo registrar el plan de migración.", 503)
  }
}
