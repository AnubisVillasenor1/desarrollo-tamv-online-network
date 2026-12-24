import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { createCommunityGroup, listCommunityGroups } from "@/lib/community/groups";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "community-groups-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const session = await getRequestSession(request.headers).catch(() => null);
    const groups = await listCommunityGroups(session?.user?.id ?? null);
    return apiJson({ groups, authenticated: Boolean(session?.user) });
  } catch (error) {
    console.error("Community groups list failed", error instanceof Error ? error.message : "unknown error");
    return apiJson({ groups: [], unavailable: true, error: "Los grupos no están disponibles temporalmente." }, 503);
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "community-groups-post", limit: 10, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers).catch(() => null);
  if (!session?.user) return apiError("Inicia sesión para crear un grupo.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, 8_192);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  const result = await createCommunityGroup(session.user.id, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ group: result.group }, 201);
}
