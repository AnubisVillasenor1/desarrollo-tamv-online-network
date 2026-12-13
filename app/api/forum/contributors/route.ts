import { listTopContributors } from "@/lib/forum/community";
import { forumRead } from "@/lib/forum/route";
import { apiJson } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return forumRead("contributors list", async () => apiJson({ contributors: await listTopContributors() }));
}
