import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest } from "@/lib/http";
import { removeChatMessage } from "@/lib/community/chats";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(request: Request, context: { params: Promise<{ id: string; messageId: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "community-chat-message-delete", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers).catch(() => null);
  if (!session?.user) return apiError("Inicia sesión para retirar un mensaje.", 401);

  const { id, messageId } = await context.params;
  const role = await getAppRole(session.user.id).catch(() => "member");
  const result = await removeChatMessage({ id: session.user.id, role }, messageId);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ removed: true, messageId, channelId: id });
}
