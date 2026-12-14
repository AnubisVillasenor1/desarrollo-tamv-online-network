import { getRequestSession } from "@/lib/auth-helpers"
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http"
import { disconnectZenodoAccount } from "@/lib/zenodo/service"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const limited = await enforcePublicRateLimit(request, { scope: "zenodo-disconnect", limit: 8, windowMs: 10 * 60 * 1000 })
  if (limited) return limited
  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para desvincular tu cuenta Zenodo.", 401)
  try {
    const disconnected = await disconnectZenodoAccount(session.user.id)
    if (!disconnected) return apiError("No hay una cuenta Zenodo activa vinculada.", 404)
    return apiJson({ disconnected: true, remoteRevocationAttempted: false })
  } catch {
    return apiError("No se pudo desvincular la cuenta Zenodo.", 503)
  }
}
