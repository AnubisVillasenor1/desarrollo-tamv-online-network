import { getRequestSession, requireModeratorRequest } from "@/lib/auth-helpers";
import { resolveForumReport } from "@/lib/forum/reports";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-reports-id-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para moderar.", 401);
  const moderator = await requireModeratorRequest(request.headers, session);
  if (!moderator) return apiError("No tienes permisos de moderación.", 403);

  const { id } = await context.params;
  let input: unknown;
  try {
    input = await readJsonBody(request, 4_096);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  const result = await resolveForumReport({ id: moderator.user.id, role: moderator.role }, id, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ report: { id, status: result.status } });
}
