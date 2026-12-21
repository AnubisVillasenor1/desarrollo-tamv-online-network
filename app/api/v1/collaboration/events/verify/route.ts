import { canAdministerProject, hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { verifyCollaborationStream } from "@/lib/collaboration/store"
import { apiError, apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-events-verify-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) {
    return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  }
  const streamKey = new URL(request.url).searchParams.get("stream")?.trim() ?? "global:collaborators"
  if (!/^(?:global:(?:collaborators|github)|project:[A-Za-z0-9_-]{1,120})$/.test(streamKey)) {
    return apiError("Flujo de eventos no válido.", 400)
  }
  if (streamKey.startsWith("global:") && principal.appRole !== "admin") {
    return apiError("Solo la administración global puede verificar flujos globales.", 403)
  }
  if (streamKey.startsWith("project:")) {
    const projectId = streamKey.slice("project:".length)
    const allowed = await canAdministerProject({
      userId: principal.user.id,
      projectId,
      appRole: principal.appRole,
    })
    if (!allowed) return apiError("No administras este proyecto.", 403)
  }
  try {
    const verification = await verifyCollaborationStream(streamKey)
    return apiJson({
      streamKey,
      ...verification,
      note: "La verificación detecta alteraciones dentro de la secuencia consultada; no prueba autoría, veracidad, firma ni ausencia de truncamiento externo.",
    })
  } catch {
    return apiError("No se pudo verificar la cadena de eventos.", 503)
  }
}
