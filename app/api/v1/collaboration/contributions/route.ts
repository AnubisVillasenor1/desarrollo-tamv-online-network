import { randomUUID } from "node:crypto"
import { and, desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationProjects } from "@/lib/db/schema"
import { canReadProject, evaluateProjectAccess, getProjectOrNull, hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { canReadContribution, serializeContribution } from "@/lib/collaboration/contributions"
import { matchesGithubRepository, parseGithubPullRequestUrl } from "@/lib/collaboration/github-webhook"
import { matchesAllowedPath } from "@/lib/collaboration/policy"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { contributionCreateSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-contributions-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  const params = new URL(request.url).searchParams
  const projectId = params.get("projectId")?.trim() || null
  const mine = params.get("mine") === "true"
  if (projectId && !await canReadProject({ userId: principal.user.id, projectId, appRole: principal.appRole })) {
    return apiError("No tienes acceso de lectura a este proyecto.", 403)
  }
  if (!projectId && !mine && principal.appRole !== "admin") {
    return apiError("Selecciona un proyecto o consulta tus contribuciones.", 400)
  }

  const conditions = []
  if (projectId) conditions.push(eq(collaborationContributions.projectId, projectId))
  if (mine || (!projectId && principal.appRole !== "admin")) {
    conditions.push(eq(collaborationContributions.proposerId, principal.user.id))
  }
  try {
    const rows = await db.select().from(collaborationContributions)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(collaborationContributions.createdAt))
      .limit(200)
    const accessibleRows = principal.appRole === "admin" ? rows : (await Promise.all(
      rows.map(async (row) => await canReadContribution({
        userId: principal.user.id,
        appRole: principal.appRole,
        contribution: row,
      }) ? row : null),
    )).filter((row) => row !== null)
    return apiJson({ contributions: accessibleRows.map(serializeContribution) })
  } catch {
    return apiError("No se pudieron consultar las contribuciones.", 503)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-contributions-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  let body: unknown
  try {
    body = await readJsonBody(request, 16_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = contributionCreateSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa el proyecto, la ruta y la descripción de la contribución.", 400)
  const input = parsed.data
  const project = await getProjectOrNull(input.projectId)
  if (!project) return apiError("No se encontró el proyecto.", 404)
  if (project.status === "paused") return apiError("El proyecto está en pausa y no admite contribuciones.", 409)
  if (!project.externalContributionPaths.some((pattern) => matchesAllowedPath(input.requestedPath, pattern))) {
    return apiError("La ruta queda fuera del alcance externo del proyecto.", 403)
  }
  const pullRequest = input.sourceUrl ? parseGithubPullRequestUrl(input.sourceUrl) : null
  if (pullRequest && !matchesGithubRepository(project.stagingRepo, pullRequest.repository, process.env.GITHUB_REPOSITORY_OWNER)) {
    return apiError("El pull request no pertenece al repositorio de staging del proyecto.", 403)
  }
  if (pullRequest) {
    const [existing] = await db.select({ id: collaborationContributions.id }).from(collaborationContributions)
      .where(and(
        eq(collaborationContributions.projectId, input.projectId),
        eq(collaborationContributions.stagingPrNumber, pullRequest.number),
      ))
      .limit(1)
    if (existing) return apiError("Ya existe una contribución vinculada a este pull request.", 409)
  }
  const access = await evaluateProjectAccess({
    collaboratorId: principal.user.id,
    projectId: input.projectId,
    requestedPath: input.requestedPath,
    requestedAction: "write",
  })
  if (!access.allowed) return apiError("No tienes una concesión vigente para contribuir en esta ruta.", 403)

  try {
    const contribution = await db.transaction(async (transaction) => {
      const [project] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, input.projectId))
        .for("update")
        .limit(1)
      if (!project) return { error: "project_not_found" as const }
      if (project.status === "paused") return { error: "project_paused" as const }
      if (!project.externalContributionPaths.some((pattern) => matchesAllowedPath(input.requestedPath, pattern))) {
        return { error: "outside_project_scope" as const }
      }
      const access = await evaluateProjectAccess({
        collaboratorId: principal.user.id,
        projectId: input.projectId,
        requestedPath: input.requestedPath,
        requestedAction: "write",
        transaction,
      })
      if (!access.allowed) return { error: "forbidden" as const }
      const [created] = await transaction.insert(collaborationContributions).values({
        id: randomUUID(),
        projectId: input.projectId,
        proposerId: principal.user.id,
        title: input.title,
        summary: input.summary,
        requestedPath: input.requestedPath,
        contributionType: input.contributionType,
        state: "submitted",
        revision: 1,
        externalCode: true,
        securityReviewRequired: true,
        sourceUrl: input.sourceUrl ?? null,
        connectorManifest: input.connectorManifest ?? null,
        stagingPrNumber: pullRequest?.number ?? null,
        stagingPrUrl: pullRequest?.url ?? null,
      }).returning()
      await appendCollaborationEvent(transaction, {
        projectId: created.projectId,
        contributionId: created.id,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "contribution.state_changed",
        subjectRef: created.id,
        metadata: { fromState: "none", toState: "submitted", revision: created.revision, requestedPath: created.requestedPath },
      })
      return created
    })
    if ("error" in contribution) {
      if (contribution.error === "project_not_found") return apiError("No se encontró el proyecto.", 404)
      if (contribution.error === "project_paused") return apiError("El proyecto está en pausa y no admite contribuciones.", 409)
      if (contribution.error === "outside_project_scope") return apiError("La ruta queda fuera del alcance externo del proyecto.", 403)
      return apiError("No tienes una concesión vigente para contribuir en esta ruta.", 403)
    }
    return apiJson({ contribution: serializeContribution(contribution) }, 201)
  } catch {
    return apiError("No se pudo registrar la contribución.", 503)
  }
}
