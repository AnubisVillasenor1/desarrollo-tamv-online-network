import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { changeGroupMembership } from "@/lib/community/groups";
import { parseMembershipAction } from "@/lib/community/groups-policy";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "community-group-membership-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers).catch(() => null);
  if (!session?.user) return apiError("Inicia sesión para gestionar tu membresía.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, 2_048);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  if (!parseMembershipAction(input)) return apiError("Acción de membresía no reconocida.", 400);

  const { id } = await context.params;
  const role = await getAppRole(session.user.id).catch(() => "member");
  const result = await changeGroupMembership({ id: session.user.id, role }, id, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ status: result.status, role: result.role });
}
