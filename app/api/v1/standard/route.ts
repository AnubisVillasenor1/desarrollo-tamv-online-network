import { getStandardCatalog } from "../../../../lib/standard/index.ts"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

/**
 * Public catalog of the TAMV Open Integrity Standard.
 *
 * This endpoint publishes vocabularies, limitations and endpoint locations. It
 * does not evaluate anything and does not certify the host organization.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-standard-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return Response.json(getStandardCatalog(), {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=900",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
