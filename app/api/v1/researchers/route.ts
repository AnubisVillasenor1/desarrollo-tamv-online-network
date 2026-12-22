import { getPublicResearchers } from "@/lib/research/queries"
import { apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-researchers-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const researchers = await getPublicResearchers()
    return apiJson({ version: "1.0", records: researchers })
  } catch {
    return apiJson({ error: "El directorio no está disponible." }, 503)
  }
}
