import { opencodeError, opencodeJson, requireOpenCodeSession, WORKSPACE_ID_PATTERN } from "../../../../../lib/opencode/http.ts";
import { openCodeUsageSummary } from "../../../../../lib/opencode/metering.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uso/coste mensual propio (usuario autenticado), opcional por workspace. */
export async function GET(request: Request): Promise<Response> {
  const auth = await requireOpenCodeSession(request, "opencode-usage", 60);
  if (auth instanceof Response) return auth;
  const workspaceId = new URL(request.url).searchParams.get("workspaceId") ?? undefined;
  if (workspaceId !== undefined && !WORKSPACE_ID_PATTERN.test(workspaceId)) {
    return opencodeError("invalid_workspace", "workspaceId inválido.", 400);
  }
  try {
    const usage = await openCodeUsageSummary({ actorUserId: auth.userId, workspaceId });
    return opencodeJson({ ok: true, period: "current_month_utc", workspaceId: workspaceId ?? null, usage });
  } catch {
    return opencodeError("usage_unavailable", "Medición de uso no disponible (BD).", 503);
  }
}
