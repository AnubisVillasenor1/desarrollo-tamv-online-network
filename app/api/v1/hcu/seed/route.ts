import { getHcuSeedSummary } from "@/lib/hcu/seed-catalog"
import { apiError, apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

/**
 * Public, read-only summary of the declared HCU hypothesis seed. It exposes
 * counts and a digest only; it never applies the seed to a database and never
 * presents the seed as measured or causally validated data.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-hcu-seed-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    return apiJson(getHcuSeedSummary(), 200)
  } catch {
    return apiError("El catálogo semilla declarado de HCU no es válido.", 503)
  }
}
