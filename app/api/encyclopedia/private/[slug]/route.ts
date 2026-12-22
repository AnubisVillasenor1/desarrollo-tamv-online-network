import { and, eq } from "drizzle-orm"
import { getIndividualEncyclopediaEntitlement } from "@/lib/encyclopedia/private-access"
import { db } from "@/lib/db"
import { encyclopediaPrivateContent } from "@/lib/db/schema"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Cookie, Authorization",
  "X-Content-Type-Options": "nosniff",
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "encyclopedia-private-slug-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const access = await getIndividualEncyclopediaEntitlement(request)
    if (!access.session) return Response.json({ error: "authentication_required" }, { status: 401, headers: privateHeaders })
    if (!access.entitled) return Response.json({ error: "individual_membership_required" }, { status: 403, headers: privateHeaders })

    const { slug } = await params
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
      return Response.json({ error: "not_found" }, { status: 404, headers: privateHeaders })
    }

    const [chapter] = await db
      .select({
        slug: encyclopediaPrivateContent.slug,
        title: encyclopediaPrivateContent.title,
        summary: encyclopediaPrivateContent.summary,
        contentMarkdown: encyclopediaPrivateContent.contentMarkdown,
        accessTier: encyclopediaPrivateContent.accessTier,
        version: encyclopediaPrivateContent.version,
        sourceUrl: encyclopediaPrivateContent.sourceUrl,
        license: encyclopediaPrivateContent.license,
        publishedAt: encyclopediaPrivateContent.publishedAt,
        updatedAt: encyclopediaPrivateContent.updatedAt,
      })
      .from(encyclopediaPrivateContent)
      .where(and(
        eq(encyclopediaPrivateContent.slug, slug),
        eq(encyclopediaPrivateContent.status, "published"),
        eq(encyclopediaPrivateContent.accessTier, "individual"),
        eq(encyclopediaPrivateContent.rightsConfirmed, true),
      ))
      .limit(1)

    if (!chapter) return Response.json({ error: "not_found" }, { status: 404, headers: privateHeaders })
    const sourceUrl = chapter.sourceUrl && /^https:\/\//i.test(chapter.sourceUrl) ? chapter.sourceUrl : null
    return Response.json({ chapter: { ...chapter, sourceUrl } }, { headers: privateHeaders })
  } catch {
    return Response.json({ error: "private_encyclopedia_unavailable" }, { status: 503, headers: privateHeaders })
  }
}
