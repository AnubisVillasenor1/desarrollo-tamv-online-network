import { manageSanction } from "@/lib/forum/community";
import { forumWrite } from "@/lib/forum/route";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-sanctions-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  return forumWrite(request, (actor, input) => manageSanction(actor, input));
}
