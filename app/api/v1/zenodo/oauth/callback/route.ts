import { timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { getRequestSession } from "@/lib/auth-helpers"
import { apiError } from "@/lib/http"
import { loadZenodoConfig } from "@/lib/zenodo/config"
import { ZENODO_STATE_COOKIE, isZenodoOAuthState } from "@/lib/zenodo/oauth"
import { completeZenodoLink, ZenodoServiceError } from "@/lib/zenodo/service"
import { getSiteOrigin, OFFICIAL_SITE_ORIGIN } from "@/lib/seo"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

function sameState(expected: string, actual: string): boolean {
  if (!isZenodoOAuthState(expected) || !isZenodoOAuthState(actual)) return false
  return timingSafeEqual(Buffer.from(expected, "ascii"), Buffer.from(actual, "ascii"))
}

function redirect(outcome: string) {
  let origin = OFFICIAL_SITE_ORIGIN
  try {
    const configured = loadZenodoConfig(process.env, { allowLoopbackRedirect: process.env.NODE_ENV === "development" })
    origin = configured.ok ? new URL(configured.config.redirectUri).origin : getSiteOrigin()
  } catch {
    origin = OFFICIAL_SITE_ORIGIN
  }
  const destination = new URL("/portal/zenodo", origin)
  destination.searchParams.set("zenodo", outcome)
  return new Response(null, { status: 303, headers: { Location: destination.toString(), "Cache-Control": "no-store" } })
}

export async function GET(request: Request) {
  const cookieStore = await cookies()
  const cookieState = cookieStore.get(ZENODO_STATE_COOKIE)?.value ?? ""
  cookieStore.delete(ZENODO_STATE_COOKIE)

  const url = new URL(request.url)
  const state = url.searchParams.get("state") ?? ""
  if (!sameState(cookieState, state)) return redirect("failed")

  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Se requiere la misma sesión que inició el vínculo con Zenodo.", 401)

  if (url.searchParams.has("error")) return redirect("cancelled")
  const code = url.searchParams.get("code") ?? ""
  if (!code || code.length > 1024) return redirect("failed")

  try {
    await completeZenodoLink({ userId: session.user.id, state, code })
    return redirect("linked")
  } catch (error) {
    if (error instanceof ZenodoServiceError) {
      if (error.code === "zenodo_already_linked") return redirect("conflict")
      if (error.code === "zenodo_not_configured" || error.code === "zenodo_storage_not_configured") return redirect("unavailable")
      if (error.code === "zenodo_state_invalid") return redirect("failed")
    }
    return redirect("failed")
  }
}
