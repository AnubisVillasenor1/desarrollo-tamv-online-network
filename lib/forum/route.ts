import "server-only"

import { getAppRole, getRequestSession } from "@/lib/auth-helpers"
import { isValidForumId } from "@/lib/forum/read"
import type { ForumResult } from "@/lib/forum/community"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"

type Actor = { id: string; role: string }

/** Controles comunes de toda escritura: origen, sesión, rol y cuerpo JSON acotado. */
export async function forumWrite<T extends object>(
  request: Request,
  run: (actor: Actor, input: unknown) => Promise<ForumResult<T>>,
  topicId?: string,
): Promise<Response> {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await getRequestSession(request.headers)
  if (!session?.user) return apiError("Inicia sesión para participar en el foro.", 401)
  if (topicId !== undefined && !isValidForumId(topicId)) return apiError("Conversación no encontrada.", 404)
  let input: unknown
  try {
    input = await readJsonBody(request, 4_096)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const result = await run({ id: session.user.id, role: await getAppRole(session.user.id) }, input)
  if (!result.ok) return apiError(result.error, result.status)
  return apiJson(result)
}

/** Lectura pública que nunca expone el error interno. */
export async function forumRead(label: string, run: () => Promise<Response>): Promise<Response> {
  try {
    return await run()
  } catch (error) {
    console.error(`Community forum ${label} failed`, error instanceof Error ? error.message : "unknown error")
    return apiError("El foro no está disponible temporalmente.", 503)
  }
}
