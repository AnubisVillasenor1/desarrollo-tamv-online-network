import { setAcceptedAnswer } from "@/lib/forum/community";
import { isValidForumId } from "@/lib/forum/read";
import { forumWrite } from "@/lib/forum/route";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  return forumWrite(request, async (actor, input) => {
    const replyId = (input as { replyId?: unknown } | null)?.replyId ?? null;
    if (replyId !== null && (typeof replyId !== "string" || !isValidForumId(replyId))) {
      return { ok: false, status: 404, error: "Respuesta no encontrada." };
    }
    return setAcceptedAnswer(actor, id, replyId);
  }, id);
}
