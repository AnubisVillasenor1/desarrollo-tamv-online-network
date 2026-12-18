import { getRequestSession } from "@/lib/auth-helpers"
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http"
import { ORCID_PKCE_COOKIE } from "@/lib/orcid/oauth"
import { beginOrcidLink, OrcidServiceError } from "@/lib/orcid/service"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)

  const rateLimited = await enforcePublicRateLimit(request, {
    scope: "orcid-oauth-start",
    limit: 10,
    windowMs: 10 * 60 * 1000,
  })
  if (rateLimited) return rateLimited

  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para vincular tu ORCID.", 401)
  if (!session.user.emailVerified) return apiError("Verifica tu correo antes de vincular ORCID.", 403)

  try {
    const start = await beginOrcidLink(session.user.id)
    const response = apiJson({
      authorizationUrl: start.authorizationUrl,
      expiresAtUtc: start.expiresAt.toISOString(),
    })
    response.cookies.set({
      name: ORCID_PKCE_COOKIE,
      value: start.codeVerifier,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.max(1, Math.floor((start.expiresAt.getTime() - Date.now()) / 1000)),
    })
    return response
  } catch (error) {
    if (error instanceof OrcidServiceError) {
      if (error.code === "orcid_already_linked") {
        return apiError("Ya hay una cuenta ORCID vinculada. Revócala antes de vincular otra.", 409)
      }
      if (error.code === "orcid_not_configured" || error.code === "orcid_storage_not_configured") {
        return apiError("La vinculación con ORCID no está disponible.", 503)
      }
    }
    return apiError("No se pudo iniciar la vinculación con ORCID.", 503)
  }
}
