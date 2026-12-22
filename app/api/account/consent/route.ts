import { auth } from "@/lib/auth"
import { verifyAccountPolicyProof } from "@/lib/account-policy-proof"
import { db } from "@/lib/db"
import { accountPolicyConsents } from "@/lib/db/schema"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { ACCOUNT_POLICY_VERSION } from "@/lib/account-policy"
import { z } from "zod"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const consentSchema = z.object({
  accepted: z.literal(true),
  policyVersion: z.literal(ACCOUNT_POLICY_VERSION),
  proof: z.string().min(1).max(2_048),
}).strict()

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "account-consent-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)

  let session: Awaited<ReturnType<typeof auth.api.getSession>>
  try {
    session = await auth.api.getSession({ headers: request.headers })
  } catch {
    return apiError("La autenticación no está disponible en este momento. Reintenta.", 503)
  }
  if (!session?.user || !session.user.emailVerified) return apiError("Verifica tu correo e inicia sesión para registrar la aceptación.", 401)

  let body: unknown
  try {
    body = await readJsonBody(request, 2_048)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }

  const parsed = consentSchema.safeParse(body)
  if (!parsed.success) return apiError("La versión de la política no es válida o no se confirmó su aceptación.", 400)
  if (!verifyAccountPolicyProof(parsed.data.proof, session.user.email)) {
    return apiError("La confirmación venció o no corresponde a esta cuenta.", 403)
  }

  try {
    await db.insert(accountPolicyConsents).values({
      id: crypto.randomUUID(),
      userId: session.user.id,
      policyKey: "privacy_participation",
      policyVersion: ACCOUNT_POLICY_VERSION,
      policyPath: "/privacidad",
      source: "signup",
      acceptedAt: new Date(),
    }).onConflictDoNothing()

    return apiJson({ saved: true, policyVersion: ACCOUNT_POLICY_VERSION })
  } catch (error) {
    console.error("TAMV account policy consent could not be persisted", {
      errorType: error instanceof Error ? error.name : "unknown",
    })
    return apiError("No fue posible guardar la aceptación. Puedes reintentar sin crear otra cuenta.", 503)
  }
}
