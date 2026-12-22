import { getIndividualEncyclopediaEntitlement, listPublishedPrivateChapters } from "@/lib/encyclopedia/private-access"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Cookie, Authorization",
  "X-Content-Type-Options": "nosniff",
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "encyclopedia-private-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const access = await getIndividualEncyclopediaEntitlement(request)
    if (!access.session) return Response.json({ error: "authentication_required" }, { status: 401, headers: privateHeaders })
    if (!access.entitled) return Response.json({ error: "individual_membership_required" }, { status: 403, headers: privateHeaders })
    const chapters = await listPublishedPrivateChapters()
    return Response.json({ chapters }, { headers: privateHeaders })
  } catch {
    return Response.json({ error: "private_encyclopedia_unavailable" }, { status: 503, headers: privateHeaders })
  }
}
