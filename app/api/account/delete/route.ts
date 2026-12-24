import { auth } from "@/lib/auth"
import { accountErasureGate } from "@/lib/account-erasure-gate"
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Eliminación de la cuenta por la propia persona: fail-closed.
 *
 * No borra ningún dato. Devuelve 409 con el bloqueo exacto
 * (BLOCKED_PENDING_ERASURE_POLICY) hasta que exista política de retención
 * aprobada y migración que resuelva las FK RESTRICT; ver
 * lib/account-erasure-gate.ts y scripts/audit-account-erasure.mjs.
 */
export async function DELETE(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "account-erasure-delete", limit: 10, windowMs: 60_000 })
  if (limited) return limited
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)

  let session: Awaited<ReturnType<typeof auth.api.getSession>>
  try {
    session = await auth.api.getSession({ headers: request.headers })
  } catch {
    return apiError("La autenticación no está disponible en este momento. Reintenta.", 503)
  }
  if (!session?.user) return apiError("Inicia sesión para solicitar la eliminación de tu cuenta.", 401)

  const gate = accountErasureGate()
  return apiJson(
    {
      deleted: false,
      code: gate.code,
      error:
        "La eliminación de cuenta aún no está habilitada: falta la política de retención aprobada. No se borró ningún dato.",
      blockers: gate.blockers,
      nextSteps: gate.nextSteps,
    },
    409,
  )
}
