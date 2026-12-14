import { getRequestSession } from "@/lib/auth-helpers"
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http"
import { ZENODO_STATE_COOKIE } from "@/lib/zenodo/oauth"
import { beginZenodoLink, ZenodoServiceError } from "@/lib/zenodo/service"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const limited = await enforcePublicRateLimit(request, { scope: "zenodo-oauth-start", limit: 8, windowMs: 10 * 60 * 1000 })
  if (limited) return limited
  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para vincular tu cuenta Zenodo.", 401)

  try {
    const start = await beginZenodoLink(session.user.id)
    const response = apiJson({ authorizationUrl: start.authorizationUrl, expiresAtUtc: start.expiresAt.toISOString() })
    response.cookies.set({
      name: ZENODO_STATE_COOKIE,
      value: start.state,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.max(1, Math.floor((start.expiresAt.getTime() - Date.now()) / 1000)),
    })
    return response
  } catch (error) {
    if (error instanceof ZenodoServiceError) {
      if (error.code === "zenodo_already_linked") return apiError("Ya hay una cuenta Zenodo vinculada. Desvincúlala antes de vincular otra.", 409)
      if (error.code === "zenodo_not_configured" || error.code === "zenodo_storage_not_configured") {
        return apiError("La vinculación con Zenodo no está disponible en este entorno.", 503)
      }
    }
    return apiError("No se pudo iniciar la vinculación con Zenodo.", 503)
  }
}
