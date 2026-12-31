import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"
import { pool } from "@/lib/db"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"

const authHandler = toNextJsHandler(auth)

const NO_STORE = { "cache-control": "no-store" }

async function databaseReachable(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      pool.query("select 1").then(() => true),
      new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), 800) }),
    ])
  } catch {
    return false
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/**
 * Read-only auth endpoints. Better Auth throws a 500 when Postgres is
 * unreachable; that would badge every public page as broken because the header
 * asks for the session. A dead database must read as "anonymous", never as a
 * failed page and never as an authenticated session.
 */
export function unavailableResponse(): Response {
  return Response.json(
    { code: "auth_unavailable", error: "El servicio de cuentas no está disponible temporalmente." },
    { status: 503, headers: NO_STORE },
  )
}

export async function GET(request: Request) {
  let response: Response
  try {
    response = await authHandler.GET(request)
  } catch {
    response = dropDatabaseResponse(request) ?? unavailableResponse()
  }
  if (response.status < 500) return response
  if (await databaseReachable()) return response
  return dropDatabaseResponse(request) ?? unavailableResponse()
}

function dropDatabaseResponse(request: Request): Response | null {
  const pathname = new URL(request.url).pathname
  if (pathname.endsWith("/get-session")) {
    return Response.json(null, { status: 200, headers: NO_STORE })
  }
  return null
}

const SENSITIVE_AUTH_PATHS = [
  /\/sign-in\/email\/?$/,
  /\/sign-up\/email\/?$/,
  /\/forget-password\/?$/,
  /\/reset-password\/?$/,
  /\/send-verification-email\/?$/,
  /\/change-password\/?$/,
  /\/verify-email\/?$/,
]

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname
  const requiresAbuseLimit = SENSITIVE_AUTH_PATHS.some((pattern) => pattern.test(pathname))

  if (requiresAbuseLimit) {
    const rateLimited = await enforcePublicRateLimit(request, {
      scope: "auth-sensitive",
      limit: 20,
      windowMs: 10 * 60 * 1000,
    })
    if (rateLimited) return rateLimited
  }

  // A missing signing secret or an unreachable database must surface as a
  // declared 503, never as an unhandled 500 from the auth library.
  try {
    return authHandler.POST(request).catch(() => unavailableResponse())
  } catch {
    return unavailableResponse()
  }
}
