import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { createChatChannel, listChatChannels } from "@/lib/community/chats";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "community-chats-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const session = await getRequestSession(request.headers).catch(() => null);
    const channels = await listChatChannels(session?.user?.id ?? null);
    return apiJson({ channels, authenticated: Boolean(session?.user) });
  } catch (error) {
    console.error("Community chats list failed", error instanceof Error ? error.message : "unknown error");
    return apiJson({ channels: [], unavailable: true, error: "Los chats no están disponibles temporalmente." }, 503);
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "community-chats-post", limit: 10, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers).catch(() => null);
  if (!session?.user) return apiError("Inicia sesión para crear un canal.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, 4_096);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  const role = await getAppRole(session.user.id).catch(() => "member");
  const result = await createChatChannel({ id: session.user.id, role }, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ channel: result.channel }, 201);
}
