import { getRequestSession } from "@/lib/auth-helpers"
import { apiError, apiJson } from "@/lib/http"
import { getZenodoConnectionView } from "@/lib/zenodo/service"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para consultar tu cuenta Zenodo.", 401)
  try {
    return apiJson({ connection: await getZenodoConnectionView(session.user.id) })
  } catch {
    return apiError("No se pudo consultar el estado de Zenodo.", 503)
  }
}
