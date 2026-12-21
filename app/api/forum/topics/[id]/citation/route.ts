import { getCitationSource } from "@/lib/forum/community";
import { CITATION_FORMATS, formatCitation, type CitationFormat } from "@/lib/forum/content";
import { isValidForumId } from "@/lib/forum/read";
import { forumRead } from "@/lib/forum/route";
import { apiError } from "@/lib/http";
import { getSiteOrigin } from "@/lib/seo";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-topics-id-citation-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  if (!isValidForumId(id)) return apiError("Conversación no encontrada.", 404);
  const format = (new URL(request.url).searchParams.get("format") ?? "text") as CitationFormat;
  if (!CITATION_FORMATS.includes(format)) return apiError("Formato de cita no válido.", 400);
  return forumRead("citation", async () => {
    const source = await getCitationSource(id, new URL(`/foro/${id}`, getSiteOrigin()).toString());
    if (!source) return apiError("Conversación no encontrada.", 404);
    const citation = formatCitation(source, format);
    return new Response(citation.body, {
      headers: { "Content-Type": citation.contentType, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  });
}
