import { getPublicEcosystemCatalog } from "../../../../lib/ecosystem/registry.ts";

import { enforceReadOnlyRateLimit } from "../../../../lib/rate-limit/read-only.ts";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Public discovery endpoint. This intentionally returns a catalog, not a synthetic
 * health status. Integration states only advance after evidence-backed verification.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-ecosystem-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return Response.json(getPublicEcosystemCatalog(), {
    status: 200,
    headers: {
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
