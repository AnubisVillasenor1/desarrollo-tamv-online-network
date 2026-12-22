import { and, desc, eq, lt } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationEvents } from "@/lib/db/schema"
import { canAdministerProject, hasActiveCollaboratorIdentity, requireCollaboratorRequest } from "@/lib/collaboration/access"
import { canReadContribution } from "@/lib/collaboration/contributions"
import { apiError, apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

const EVENT_STREAM_PATTERN = /^(?:global:(?:collaborators|github)|project:[A-Za-z0-9_-]{1,120})$/;

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-events-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (!await hasActiveCollaboratorIdentity(principal.user.id)) {
    return apiError("La identidad no está activa o no tiene el CLA vigente.", 403)
  }

  const params = new URL(request.url).searchParams
  const streamKey = params.get("stream")?.trim() || "global:collaborators"
  const contributionId = params.get("contribution")?.trim() || null
  const limitValue = Number(params.get("limit") || "50")
  const beforeValue = params.get("before")
  const limit = Number.isInteger(limitValue) && limitValue >= 1 && limitValue <= 200 ? limitValue : null
  const beforeSequence = beforeValue === null ? null : Number(beforeValue)

  if (!EVENT_STREAM_PATTERN.test(streamKey)) return apiError("Flujo de eventos no válido.", 400)
  if (limit === null) return apiError("El límite debe ser un entero entre 1 y 200.", 400)
  if (beforeSequence !== null && (!Number.isSafeInteger(beforeSequence) || beforeSequence < 1)) {
    return apiError("El cursor de eventos no es válido.", 400)
  }
  if (contributionId !== null && !/^[A-Za-z0-9_-]{1,120}$/.test(contributionId)) {
    return apiError("Contribución no válida.", 400)
  }

  if (contributionId !== null) {
    const [contribution] = await db.select().from(collaborationContributions)
      .where(eq(collaborationContributions.id, contributionId))
      .limit(1)
    if (!contribution) return apiError("No se encontró la contribución.", 404)
    const allowed = await canReadContribution({
      userId: principal.user.id,
      appRole: principal.appRole,
      contribution,
    })
    if (!allowed) return apiError("No puedes consultar los eventos de esta contribución.", 403)
  } else if (streamKey.startsWith("global:")) {
    if (principal.appRole !== "admin") {
      return apiError("Solo la administración global puede consultar flujos globales.", 403)
    }
  } else {
    const projectId = streamKey.slice("project:".length)
    const allowed = await canAdministerProject({ userId: principal.user.id, projectId, appRole: principal.appRole })
    if (!allowed) return apiError("No administras este proyecto.", 403)
  }

  try {
    const conditions = [eq(collaborationEvents.streamKey, streamKey)]
    if (contributionId !== null) conditions.push(eq(collaborationEvents.contributionId, contributionId))
    if (beforeSequence !== null) conditions.push(lt(collaborationEvents.sequence, beforeSequence))
    const rows = await db.select({
      id: collaborationEvents.id,
      projectId: collaborationEvents.projectId,
      streamKey: collaborationEvents.streamKey,
      contributionId: collaborationEvents.contributionId,
      sequence: collaborationEvents.sequence,
      eventId: collaborationEvents.eventId,
      occurredAt: collaborationEvents.occurredAt,
      actorRef: collaborationEvents.actorRef,
      action: collaborationEvents.action,
      subjectRef: collaborationEvents.subjectRef,
      outcome: collaborationEvents.outcome,
      policyVersion: collaborationEvents.policyVersion,
      metadata: collaborationEvents.metadata,
      previousHash: collaborationEvents.previousHash,
      eventHash: collaborationEvents.eventHash,
    }).from(collaborationEvents)
      .where(and(...conditions))
      .orderBy(desc(collaborationEvents.sequence))
      .limit(limit + 1)

    const hasMore = rows.length > limit
    const events = rows.slice(0, limit).map((event) => ({
      ...event,
      occurredAt: event.occurredAt.toISOString(),
    }))
    return apiJson({
      streamKey,
      contributionId,
      events,
      nextBeforeSequence: hasMore ? events.at(-1)?.sequence ?? null : null,
      note: "La cadena detecta alteraciones dentro de la secuencia consultada; no prueba autoría, veracidad, firma ni ausencia de truncamiento externo.",
    })
  } catch {
    return apiError("No se pudieron consultar los eventos de gobernanza.", 503)
  }
}
