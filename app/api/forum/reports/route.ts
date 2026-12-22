import { getRequestSession, requireModeratorRequest } from "@/lib/auth-helpers";
import { createForumReport, listOpenForumReports } from "@/lib/forum/reports";
import { FORUM_LIMITS } from "@/lib/forum/policy";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-reports-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para reportar contenido.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, 4_096);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  const result = await createForumReport(session.user.id, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ report: { id: result.id, status: "open" } }, 201);
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-reports-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para ver la cola de moderación.", 401);
  const moderator = await requireModeratorRequest(request.headers, session);
  if (!moderator) return apiError("No tienes permisos de moderación.", 403);

  const result = await listOpenForumReports({ id: moderator.user.id, role: moderator.role });
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ reports: result.reports, limits: { maxExcerpt: 400, perHourPerUser: FORUM_LIMITS.reportsPerHour } });
}
