import { listRevisions } from "@/lib/forum/community";
import { isValidForumId } from "@/lib/forum/read";
import { forumRead } from "@/lib/forum/route";
import { apiError, apiJson } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  const replyId = new URL(request.url).searchParams.get("replyId");
  if (!isValidForumId(id) || (replyId !== null && !isValidForumId(replyId))) return apiError("Conversación no encontrada.", 404);
  return forumRead("revision list", async () => {
    const revisions = await listRevisions(id, replyId);
    return revisions ? apiJson({ revisions }) : apiError("Conversación no encontrada.", 404);
  });
}
