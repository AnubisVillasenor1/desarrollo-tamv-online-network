import { setTopicSubscription } from "@/lib/forum/community";
import { forumWrite } from "@/lib/forum/route";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  return forumWrite(request, (actor, input) => setTopicSubscription(actor.id, id, input), id);
}
