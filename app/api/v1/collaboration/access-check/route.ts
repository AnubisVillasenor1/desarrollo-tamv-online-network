import { hasActiveCollaboratorIdentity, requireCollaboratorRequest, evaluateProjectAccess } from "@/lib/collaboration/access"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { projectAccessCheckSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-access-check-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  let body: unknown
  try {
    body = await readJsonBody(request, 8_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = projectAccessCheckSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa proyecto, ruta y acción solicitada.", 400)
  if (parsed.data.collaboratorId !== principal.user.id && principal.appRole !== "admin") {
    return apiError("Solo puedes consultar tus propias autorizaciones.", 403)
  }
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) {
    return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  }
  try {
    const decision = await evaluateProjectAccess(parsed.data)
    return apiJson(decision)
  } catch {
    return apiError("No se pudo evaluar la autorización.", 503)
  }
}
