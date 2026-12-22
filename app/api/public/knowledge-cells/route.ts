import { createHash } from "node:crypto"
import { getPublicKnowledgeRepo } from "../../../../lib/knowledge/cell-registry.ts"

import { enforceReadOnlyRateLimit } from "../../../../lib/rate-limit/read-only.ts";
export const runtime = "nodejs"
export const revalidate = 300

/** Public read-only catalogue of cell contracts; it does not invoke cell services. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "public-knowledge-cells-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const body = JSON.stringify(getPublicKnowledgeRepo())
    const etag = `"${createHash("sha256").update(body).digest("hex")}"`
    const headers = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
    })
    const validators = request.headers.get("if-none-match")?.split(",").map((value) => value.trim()) ?? []
    if (validators.some((value) => value === "*" || value.replace(/^W\//, "") === etag)) {
      return new Response(null, { status: 304, headers })
    }
    return new Response(body, { status: 200, headers })
  } catch {
    return Response.json(
      { error: "knowledge_cell_registry_unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
    )
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, If-None-Match",
      "Access-Control-Max-Age": "86400",
    },
  })
}
