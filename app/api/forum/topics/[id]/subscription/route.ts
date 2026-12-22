import { setTopicSubscription } from "@/lib/forum/community";
import { forumWrite } from "@/lib/forum/route";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-subscription-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  return forumWrite(request, (actor, input) => setTopicSubscription(actor.id, id, input), id);
}
