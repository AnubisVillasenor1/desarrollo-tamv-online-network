import { createAccountPolicyProof } from "@/lib/account-policy-proof"
import { ACCOUNT_POLICY_VERSION } from "@/lib/account-policy"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { enforcePublicRateLimit } from "@/lib/rate-limit/server"
import { z } from "zod"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const proofRequestSchema = z.object({
  accepted: z.literal(true),
  email: z.string().trim().email().max(254),
  policyVersion: z.literal(ACCOUNT_POLICY_VERSION),
}).strict()

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)

  const rateLimited = await enforcePublicRateLimit(request, {
    scope: "account-consent-proof",
    limit: 10,
    windowMs: 10 * 60 * 1000,
  })
  if (rateLimited) return rateLimited

  let body: unknown
  try {
    body = await readJsonBody(request, 2_048)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }

  const parsed = proofRequestSchema.safeParse(body)
  if (!parsed.success) return apiError("No fue posible preparar la aceptación de la política.", 400)

  try {
    return apiJson({ proof: createAccountPolicyProof(parsed.data.email) })
  } catch {
    return apiError("El servicio de cuentas no está disponible en este momento.", 503)
  }
}
