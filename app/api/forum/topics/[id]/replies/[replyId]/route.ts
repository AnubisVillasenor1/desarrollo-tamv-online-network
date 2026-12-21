import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { removeForumReply } from "@/lib/forum/removal";
import { editForumPost } from "@/lib/forum/community";
import { FORUM_LIMITS } from "@/lib/forum/policy";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, readOptionalJsonBody, RequestBodyError } from "@/lib/http";
import { UUID_PATTERN } from "@/lib/validation/uuid";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(request: Request, context: { params: Promise<{ id: string; replyId: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-replies-replyId-delete", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para eliminar una respuesta.", 401);

  const { id, replyId } = await context.params;
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(replyId)) return apiError("Respuesta no encontrada.", 404);

  let input: unknown;
  try {
    input = await readOptionalJsonBody(request);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }

  // Ownership and the required reason are decided inside the removal transaction.
  const role = await getAppRole(session.user.id);
  const result = await removeForumReply({ id: session.user.id, role }, id, replyId, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ removed: true, id: replyId });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string; replyId: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-replies-replyId-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para editar.", 401);
  const { id, replyId } = await context.params;
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(replyId)) return apiError("Respuesta no encontrada.", 404);
  let input: unknown;
  try {
    input = await readJsonBody(request, FORUM_LIMITS.replyMax * 4 + 2_048);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const result = await editForumPost(session.user.id, id, replyId, input);
  if (!result.ok) return apiError(result.error, result.status);
  return apiJson({ version: result.version, contentSha256: result.contentSha256 });
}
