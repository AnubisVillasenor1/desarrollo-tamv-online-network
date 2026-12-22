import { randomUUID } from "node:crypto"
import { desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationGrants, collaborators, user } from "@/lib/db/schema"
import { canAdministerProject, getProjectOrNull, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { isCurrentCla } from "@/lib/collaboration/cla"
import { permissionLevelForRole } from "@/lib/collaboration/policy"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { collaborationGrantSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-grants-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (principal.appRole !== "admin") return apiError("Solo administración puede enumerar concesiones.", 403)
  if (principal.collaborator.status !== "active" || !isCurrentCla(principal.collaborator.claVersion ?? "", principal.collaborator.claSha512 ?? "")) {
    return apiError("La identidad administrativa no está activa o no tiene el CLA vigente.", 403)
  }
  try {
    const grants = await db.select({
      id: collaborationGrants.id,
      collaboratorId: collaborationGrants.collaboratorId,
      displayName: user.name,
      githubHandle: collaborators.githubHandle,
      collaboratorStatus: collaborators.status,
      projectId: collaborationGrants.projectId,
      role: collaborationGrants.role,
      allowedPaths: collaborationGrants.allowedPaths,
      status: collaborationGrants.status,
      startsAtUtc: collaborationGrants.startsAt,
      expiresAtUtc: collaborationGrants.expiresAt,
      createdAt: collaborationGrants.createdAt,
      revokedAt: collaborationGrants.revokedAt,
      revocationReason: collaborationGrants.revocationReason,
    }).from(collaborationGrants)
      .innerJoin(collaborators, eq(collaborators.id, collaborationGrants.collaboratorId))
      .innerJoin(user, eq(user.id, collaborators.id))
      .orderBy(desc(collaborationGrants.createdAt))
      .limit(200)
    return apiJson({ grants: grants.map((grant) => ({
      ...grant,
      permissionLevel: permissionLevelForRole(grant.role),
      startsAtUtc: grant.startsAtUtc.toISOString(),
      expiresAtUtc: grant.expiresAtUtc?.toISOString() ?? null,
      createdAt: grant.createdAt.toISOString(),
      revokedAt: grant.revokedAt?.toISOString() ?? null,
    })) })
  } catch {
    return apiError("No se pudieron consultar las concesiones.", 503)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-grants-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  let body: unknown
  try {
    body = await readJsonBody(request, 16_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = collaborationGrantSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa la identidad, el rol, las rutas y el vencimiento.", 400)
  const input = parsed.data
  const project = await getProjectOrNull(input.projectId)
  if (!project) return apiError("No se encontró el proyecto.", 404)
  if (project.status === "paused") return apiError("El proyecto está en pausa y no admite nuevas concesiones.", 409)
  if (input.allowedPaths.some((path) => !project.externalContributionPaths.includes(path))) {
    return apiError("Las rutas exceden el alcance externo configurado para el proyecto.", 403)
  }
  if (principal.appRole !== "admin") {
    if (["admin", "project_owner"].includes(input.role)) return apiError("Solo administración global puede conceder administración o propiedad de proyecto.", 403)
    if (input.collaboratorId === principal.user.id) return apiError("No puedes concederte permisos a ti mismo.", 403)
  }

  try {
    const result = await db.transaction(async (transaction) => {
      const canManage = await canAdministerProject({
        userId: principal.user.id,
        projectId: input.projectId,
        appRole: principal.appRole,
        transaction,
      })
      if (!canManage) return { error: "forbidden" as const }
      const [target] = await transaction.select().from(collaborators)
        .where(eq(collaborators.id, input.collaboratorId))
        .for("update")
        .limit(1)
      if (!target) return { error: "collaborator_not_found" as const }
      if (target.status !== "active" || !isCurrentCla(target.claVersion ?? "", target.claSha512 ?? "")) {
        return { error: "cla_required" as const }
      }
      const [grant] = await transaction.insert(collaborationGrants).values({
        id: randomUUID(),
        collaboratorId: input.collaboratorId,
        projectId: input.projectId,
        role: input.role,
        allowedPaths: input.allowedPaths,
        startsAt: input.startsAtUtc ? new Date(input.startsAtUtc) : new Date(),
        expiresAt: input.expiresAtUtc ? new Date(input.expiresAtUtc) : null,
        grantedBy: principal.user.id,
      }).returning()
      await appendCollaborationEvent(transaction, {
        projectId: grant.projectId,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "collaborator.access.granted",
        subjectRef: grant.id,
        metadata: {
          collaboratorId: target.id,
          role: grant.role,
          permissionLevel: permissionLevelForRole(grant.role),
          startsAtUtc: grant.startsAt.toISOString(),
          expiresAtUtc: grant.expiresAt?.toISOString() ?? null,
        },
      })
      return { grant }
    })
    if ("error" in result) {
      if (result.error === "forbidden") return apiError("No administras este proyecto.", 403)
      if (result.error === "collaborator_not_found") return apiError("No se encontró la identidad de colaborador.", 404)
      return apiError("La persona colaboradora debe estar activa y haber aceptado el CLA vigente.", 409)
    }
    return apiJson({
      grant: {
        id: result.grant.id,
        projectId: result.grant.projectId,
        role: result.grant.role,
        permissionLevel: permissionLevelForRole(result.grant.role),
        allowedPaths: result.grant.allowedPaths,
        startsAtUtc: result.grant.startsAt.toISOString(),
        expiresAtUtc: result.grant.expiresAt?.toISOString() ?? null,
      },
    }, 201)
  } catch {
    return apiError("No se pudo registrar la concesión.", 503)
  }
}
