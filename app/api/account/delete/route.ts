import type { PoolClient } from "pg"
import { auth } from "@/lib/auth"
import { accountErasureGate } from "@/lib/account-erasure-gate"
import { AccountErasureError, eraseAccount } from "@/lib/account-erasure"
import { pool } from "@/lib/db"
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Eliminación de la cuenta por la propia persona.
 *
 * Desactivada por defecto (TAMV_ACCOUNT_ERASURE_ENABLED): sin la variable
 * responde 409 con el bloqueo exacto y no borra nada. Cuando está habilitada,
 * anonimiza la cuenta y borra credenciales, sesiones, suscripciones push y
 * preferencias en una única transacción (lib/account-erasure.ts).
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
  if (!gate.enabled) {
    return apiJson(
      {
        deleted: false,
        code: gate.code,
        error:
          "La eliminación de cuenta aún no está habilitada por operación. No se borró ningún dato.",
        blockers: gate.blockers,
        nextSteps: gate.nextSteps,
      },
      409,
    )
  }

  let client: PoolClient | null = null
  try {
    client = await pool.connect()
    const report = await eraseAccount(client, { userId: session.user.id })
    return apiJson({ deleted: true, report })
  } catch (error) {
    if (error instanceof AccountErasureError && error.code === "ACCOUNT_ERASURE_NOT_FOUND") {
      return apiError("La cuenta ya no existe.", 404)
    }
    console.error("Account erasure failed", error instanceof Error ? error.message : "unknown error")
    return apiError("No fue posible completar la eliminación de la cuenta. No se borró ningún dato.", 503)
  } finally {
    client?.release()
  }
}
