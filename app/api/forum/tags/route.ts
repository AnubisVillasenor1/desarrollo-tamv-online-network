import { listPopularTags } from "@/lib/forum/community";
import { forumRead } from "@/lib/forum/route";
import { apiJson } from "@/lib/http";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-tags-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return forumRead("tags list", async () => apiJson({ tags: await listPopularTags() }));
}
