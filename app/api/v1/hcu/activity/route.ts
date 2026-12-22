import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { apiJson } from "@/lib/http"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"
import { getPublicHcuActivity, getUserHcuActivity } from "@/lib/hcu/activity-queries"

export const dynamic = "force-dynamic"

/**
 * Pulso del mapa HCU.
 *  - Sin parámetros: eventos públicos de TAMV (sin sesión).
 *  - `?scope=mine`: además proyectos y eventos propios; exige sesión.
 * Los eventos describen actividad registrada; no miden impacto ni causalidad.
 */
export async function GET(request: Request) {
  const rateLimitResponse = await enforcePublicRateLimit(request, { scope: "hcu-activity-get", limit: 60, windowMs: 60_000 })
  if (rateLimitResponse) return rateLimitResponse

  const scope = new URL(request.url).searchParams.get("scope")
  if (scope !== null && scope !== "public" && scope !== "mine") {
    return apiJson({ error: "Ámbito de actividad HCU no reconocido.", code: "hcu_activity_scope_invalid" }, 400)
  }
  const caveat = "Los eventos son registros de actividad. Su ubicación en el mapa es un anclaje explícito o léxico y no indica impacto, causalidad ni verificación independiente."
  try {
    const publicEvents = await getPublicHcuActivity()
    if (scope !== "mine") return NextResponse.json({ version: "1.0", scope: "public", events: publicEvents, projects: [], caveat }, { headers: { "Cache-Control": "no-store" } })
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return apiJson({ error: "Inicia sesión para ver la actividad de tu proyecto.", code: "hcu_activity_auth_required" }, 401)
    const mine = await getUserHcuActivity(session.user.id)
    return NextResponse.json({ version: "1.0", scope: "mine", events: [...publicEvents, ...mine.events], projects: mine.projects, caveat }, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return apiJson({ error: "La actividad HCU no está disponible.", code: "hcu_activity_unavailable" }, 503)
  }
}