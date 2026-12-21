import { verifyRuntimeProvenance } from "@/lib/governance/runtime-provenance.ts"
import { apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

/** Offline, fail-closed status for the documented runtime provenance contract. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-governance-provenance-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return apiJson(verifyRuntimeProvenance({ evaluatedAt: new Date().toISOString() }), 200)
}
