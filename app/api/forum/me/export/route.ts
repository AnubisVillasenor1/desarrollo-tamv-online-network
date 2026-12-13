import { getRequestSession } from "@/lib/auth-helpers";
import { exportOwnForumData } from "@/lib/forum/community";
import { forumRead } from "@/lib/forum/route";
import { apiError } from "@/lib/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return forumRead("data export", async () => {
    const session = await getRequestSession(request.headers);
    if (!session?.user) return apiError("Inicia sesión para exportar tu actividad.", 401);
    const data = await exportOwnForumData(session.user.id);
    return new Response(JSON.stringify({ exportedAt: new Date().toISOString(), schema: "tamv-forum-export/v1", ...data }, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="tamv-foro-mis-datos.json"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
