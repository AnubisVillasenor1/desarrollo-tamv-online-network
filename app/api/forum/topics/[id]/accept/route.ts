import { setAcceptedAnswer } from "@/lib/forum/community";
import { isValidForumId } from "@/lib/forum/read";
import { forumWrite } from "@/lib/forum/route";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-accept-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  return forumWrite(request, async (actor, input) => {
    const replyId = (input as { replyId?: unknown } | null)?.replyId ?? null;
    if (replyId !== null && (typeof replyId !== "string" || !isValidForumId(replyId))) {
      return { ok: false, status: 404, error: "Respuesta no encontrada." };
    }
    return setAcceptedAnswer(actor, id, replyId);
  }, id);
}
