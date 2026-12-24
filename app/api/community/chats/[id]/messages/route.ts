import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { listChatMessages, postChatMessage } from "@/lib/community/chats";
import { isUuid } from "@/lib/community/groups-policy";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "community-chat-messages-get", limit: 180, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  if (!isUuid(id)) return apiError("Canal no encontrado.", 404);
  const url = new URL(request.url);
  const limitParam = Number(url.searchParams.get("limit") ?? 50);
  const limit = Number.isSafeInteger(limitParam) ? Math.min(Math.max(limitParam, 1), 100) : 50;
  try {
    const session = await getRequestSession(request.headers).catch(() => null);
    const result = await listChatMessages(id, session?.user?.id ?? null, {
      limit,
      before: url.searchParams.get("before"),
    });
    if (!result) return apiError("Canal no encontrado.", 404);
    return apiJson(result);
  } catch (error) {
    console.error("Community chat messages read failed", error instanceof Error ? error.message : "unknown error");
    return apiError("El canal no está disponible temporalmente.", 503);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "community-chat-messages-post", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers).catch(() => null);
  if (!session?.user) return apiError("Inicia sesión para enviar mensajes.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, 8_192);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  const { id } = await context.params;
  const result = await postChatMessage(session.user.id, id, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ message: result.message }, 201);
}
