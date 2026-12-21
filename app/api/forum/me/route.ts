import { getRequestSession } from "@/lib/auth-helpers";
import { forumRead } from "@/lib/forum/route";
import { getMemberStanding } from "@/lib/forum/standing";
import { apiError, apiJson } from "@/lib/http";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Nivel, permisos y actividad propios, para explicar por qué algo está o no permitido. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-me-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return forumRead("standing", async () => {
    const session = await getRequestSession(request.headers);
    if (!session?.user) return apiError("Inicia sesión para ver tu nivel en el foro.", 401);
    const { level, capabilities, activity } = await getMemberStanding(session.user.id);
    return apiJson({ level, capabilities, activity });
  });
}
