import { getAppRole, getRequestSession } from "@/lib/auth-helpers"
import { isValidForumId, getVisibleTopic, toPublicTopic } from "@/lib/forum/read"
import { removeForumTopic } from "@/lib/forum/removal"
import { editForumPost } from "@/lib/forum/community"
import { FORUM_LIMITS } from "@/lib/forum/policy"
import { listTopicAttachments } from "@/lib/forum/attachments"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, readOptionalJsonBody, RequestBodyError } from "@/lib/http"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-delete", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para eliminar una conversación.", 401)

  const { id } = await context.params
  if (!isValidForumId(id)) return apiError("Conversación no encontrada.", 404)

  let input: unknown
  try {
    input = await readOptionalJsonBody(request)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }

  const role = await getAppRole(session.user.id)
  const result = await removeForumTopic({ id: session.user.id, role }, id, input)
  if (!result.ok) return apiError(result.error, result.status)
  return apiJson({ removed: true, id })
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-topics-id-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params
  if (!isValidForumId(id)) return apiError("Conversación no encontrada.", 404)

  try {
    const session = await getRequestSession(request.headers)
    const topic = await getVisibleTopic(id, session?.user?.id ?? null)
    if (!topic) return apiError("Conversación no encontrada.", 404)

    const attachments = await listTopicAttachments(id)
    return apiJson({
      topic: { ...toPublicTopic(topic), attachments },
      viewer: {
        authenticated: Boolean(session?.user),
        isAuthor: Boolean(session?.user && session.user.id === topic.userId),
      },
    })
  } catch (error) {
    console.error("Community forum topic read failed", error instanceof Error ? error.message : "unknown error")
    return apiError("La conversación no está disponible temporalmente.", 503)
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-topics-id-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para editar.", 401)
  const { id } = await context.params
  if (!isValidForumId(id)) return apiError("Conversación no encontrada.", 404)
  let input: unknown
  try {
    input = await readJsonBody(request, FORUM_LIMITS.topicBodyMax * 4 + 2_048)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const result = await editForumPost(session.user.id, id, null, input)
  if (!result.ok) return apiError(result.error, result.status)
  return apiJson({ version: result.version, contentSha256: result.contentSha256 })
}
