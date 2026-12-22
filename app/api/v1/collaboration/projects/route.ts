import { asc } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationProjects } from "@/lib/db/schema"
import { hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { apiError, apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-projects-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) {
    return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  }
  try {
    const projects = await db.select({
      id: collaborationProjects.id,
      nameEs: collaborationProjects.nameEs,
      stagingRepo: collaborationProjects.stagingRepo,
      reachabilityEs: collaborationProjects.reachabilityEs,
      defaultBranch: collaborationProjects.defaultBranch,
      externalContributionPaths: collaborationProjects.externalContributionPaths,
      securityReviewRequired: collaborationProjects.securityReviewRequired,
      tjgScanRequired: collaborationProjects.tjgScanRequired,
      status: collaborationProjects.status,
    }).from(collaborationProjects).orderBy(asc(collaborationProjects.nameEs))
    return apiJson({ projects, policyVersion: "TAMV-COL-1.0.0" })
  } catch {
    return apiError("El registro de proyectos no está disponible.", 503)
  }
}
