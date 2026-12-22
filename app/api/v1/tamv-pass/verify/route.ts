import { isTamvPassEnabled } from "@/lib/tamv-pass/tokens"
import { verifyTamvPassAccessToken } from "@/lib/tamv-pass/verifier"
import { apiError, apiJson } from "@/lib/http"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const BEARER = /^Bearer ([A-Za-z0-9._~-]{1,8192})$/

/**
 * Local consumer of a TAMV Pass bearer token. It verifies against an explicitly
 * configured public JWKS with no HTTP request. Issuer and audience are server
 * configuration, never request parameters. A successful result means the token
 * signature and bounded claims passed offline verification; it is not an
 * external identity certification or production authorization.
 */
export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-tamv-pass-verify-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isTamvPassEnabled()) return apiError("TAMV Pass no está habilitado.", 503)

  const issuer = process.env.TAMV_PASS_ISSUER?.trim() ?? ""
  const audience = process.env.TAMV_PASS_EXPECTED_AUDIENCE?.trim() ?? ""
  const rawJwks = process.env.TAMV_PASS_LOCAL_JWKS_JSON?.trim() ?? ""
  if (!issuer || !audience || !rawJwks) {
    return apiError("El verificador local de TAMV Pass no está configurado.", 503)
  }

  let localJwks: unknown
  try {
    localJwks = JSON.parse(rawJwks)
  } catch {
    return apiError("El JWKS público local de TAMV Pass no es válido.", 503)
  }

  const match = BEARER.exec(request.headers.get("authorization") ?? "")
  if (!match) return apiError("Se requiere un token TAMV Pass.", 401)

  try {
    const identity = await verifyTamvPassAccessToken(match[1], audience, {
      issuer,
      localJwks,
    })
    return apiJson({
      verified: true,
      subject: identity.subject,
      scopes: identity.scopes,
      semantics: "Offline token verification only; no external identity certification or production authorization.",
    }, 200)
  } catch {
    return apiError("El token TAMV Pass no es válido.", 401)
  }
}
