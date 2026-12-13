import { manageSanction } from "@/lib/forum/community";
import { forumWrite } from "@/lib/forum/route";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return forumWrite(request, (actor, input) => manageSanction(actor, input));
}
