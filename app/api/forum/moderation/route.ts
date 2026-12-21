import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { requireModeratorRequest } from "@/lib/auth-helpers";
import { notifyForumMember } from "@/lib/forum/notify";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { UUID_PATTERN } from "@/lib/validation/uuid";
import { sanitizeForumText } from "@/lib/forum/policy";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const VISIBILITY = ["visible", "hidden", "removed"] as const;
const LOCK_STATES = ["open", "locked"] as const;
type EntityType = "topic" | "reply";

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-moderation-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const moderator = await requireModeratorRequest(request.headers);
  if (!moderator) return apiError("Se requieren permisos editoriales para consultar la cola de moderación.", 403);
  const topicId = new URL(request.url).searchParams.get("topicId");
  if (topicId !== null) {
    if (!UUID_PATTERN.test(topicId)) return apiError("El identificador de la conversación no es válido.", 400);
    try {
      const topic = await pool.query(
        "SELECT id, title FROM public.forum_topics WHERE id=$1 LIMIT 1",
        [topicId],
      );
      if (!topic.rowCount) return apiError("La conversación no existe.", 404);
      const replies = await pool.query(
        `SELECT r.id, r.body, r.moderation_status AS "moderationStatus",
                r.moderation_reason AS "moderationReason",
                r.created_at AS "createdAt", u.name AS "authorName"
           FROM public.forum_replies r
           JOIN public."user" u ON u.id=r.user_id
          WHERE r.topic_id=$1
          ORDER BY r.created_at ASC, r.id ASC
          LIMIT 500`,
        [topicId],
      );
      return apiJson({ topic: topic.rows[0], replies: replies.rows });
    } catch (error) {
      console.error("Community forum reply moderation queue failed", error instanceof Error ? error.message : "unknown error");
      return apiError("No fue posible cargar las respuestas de la conversación.", 503);
    }
  }
  try {
    const result = await pool.query(
      `SELECT t.id, t.title, t.body, t.category, t.status,
              t.moderation_status AS "moderationStatus",
              t.moderation_reason AS "moderationReason",
              t.created_at AS "createdAt", t.last_activity_at AS "lastActivityAt",
              u.name AS "authorName", COUNT(r.id)::int AS "replyCount"
         FROM public.forum_topics t
         JOIN public."user" u ON u.id=t.user_id
         LEFT JOIN public.forum_replies r ON r.topic_id=t.id
        GROUP BY t.id, u.name
        ORDER BY t.last_activity_at DESC, t.id DESC
        LIMIT 100`,
    );
    return apiJson({ topics: result.rows });
  } catch (error) {
    console.error("Community forum moderation queue failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible cargar la cola de moderación.", 503);
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-moderation-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const moderator = await requireModeratorRequest(request.headers);
  if (!moderator) return apiError("Se requieren permisos editoriales para moderar el foro.", 403);
  let input: unknown;
  try { input = await readJsonBody(request, 4_096); }
  catch (error) { return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return apiError("Contenido no válido.", 400);

  const data = input as Record<string, unknown>;
  const entityType = data.entityType;
  const entityId = typeof data.entityId === "string" ? data.entityId : "";
  const reason = typeof data.reason === "string" ? sanitizeForumText(data.reason) : "";
  const visibility = data.visibility;
  const lockStatus = data.lockStatus;
  if ((entityType !== "topic" && entityType !== "reply") || !UUID_PATTERN.test(entityId)) return apiError("El tipo o identificador del elemento no es válido.", 400);
  if (reason.length < 10 || reason.length > 1000) return apiError("Indica una justificación de moderación de 10 a 1000 caracteres.", 400);
  if (visibility === undefined && lockStatus === undefined) return apiError("Indica un cambio de visibilidad o de estado de conversación.", 400);
  if (visibility !== undefined && !(VISIBILITY as readonly unknown[]).includes(visibility)) return apiError("Estado de visibilidad no válido.", 400);
  if (lockStatus !== undefined && (entityType !== "topic" || !(LOCK_STATES as readonly unknown[]).includes(lockStatus))) return apiError("El bloqueo solo aplica a conversaciones y debe ser open o locked.", 400);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = entityType === "topic"
      ? await client.query("SELECT id, status, moderation_status, user_id, moderated_by, id AS topic_id FROM public.forum_topics WHERE id=$1 FOR UPDATE", [entityId])
      : await client.query("SELECT id, moderation_status, user_id, moderated_by, topic_id FROM public.forum_replies WHERE id=$1 FOR UPDATE", [entityId]);
    if (!found.rowCount) { await client.query("ROLLBACK"); return apiError("El elemento del foro no existe.", 404); }

    const current = found.rows[0] as { id: string; status?: string; moderation_status: string; topic_id: string; user_id: string; moderated_by: string | null };
    // Si la propia persona autora retiró su contenido, moderación no puede volver a publicarlo.
    if (current.moderation_status === "removed" && current.moderated_by === current.user_id
      && visibility !== undefined && visibility !== "removed") {
      await client.query("ROLLBACK");
      return apiError("La persona autora retiró este contenido; no puede restaurarse.", 409);
    }
    const previousState = { ...(current.status ? { lockStatus: current.status } : {}), visibility: current.moderation_status };
    const nextLockStatus = lockStatus === undefined ? current.status : lockStatus as string;
    const nextVisibility = visibility === undefined ? current.moderation_status : visibility as string;
    const changedLock = nextLockStatus !== current.status;
    const changedVisibility = nextVisibility !== current.moderation_status;
    if (!changedLock && !changedVisibility) { await client.query("ROLLBACK"); return apiError("El elemento ya tiene el estado solicitado; no se registró ningún cambio.", 409); }

    if (entityType === "topic") {
      await client.query("UPDATE public.forum_topics SET status=$2, moderation_status=$3, moderated_by=$4, moderated_at=now(), moderation_reason=$5 WHERE id=$1",
        [entityId, nextLockStatus, nextVisibility, moderator.user.id, reason]);
    } else {
      await client.query("UPDATE public.forum_replies SET moderation_status=$2, moderated_by=$3, moderated_at=now(), moderation_reason=$4 WHERE id=$1",
        [entityId, nextVisibility, moderator.user.id, reason]);
    }
    const action = changedLock && changedVisibility
      ? "state_changed"
      : changedLock
        ? nextLockStatus === "locked" ? "locked" : "unlocked"
        : nextVisibility === "hidden" ? "hidden" : nextVisibility === "removed" ? "removed" : "restored";
    const nextState = { ...(nextLockStatus ? { lockStatus: nextLockStatus } : {}), visibility: nextVisibility };
    await client.query(
      `INSERT INTO public.forum_moderation_events
        (id, actor_user_id, entity_type, entity_id, topic_id, action,
         previous_state, new_state, reason, previous_status, new_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11)`,
      [
        randomUUID(),
        moderator.user.id,
        entityType as EntityType,
        entityId,
        current.topic_id,
        action,
        JSON.stringify(previousState),
        JSON.stringify(nextState),
        reason,
        changedLock ? current.status ?? null : null,
        changedLock ? nextLockStatus ?? null : null,
      ]);
    const author = await client.query(
      entityType === "topic" ? "SELECT user_id FROM public.forum_topics WHERE id=$1" : "SELECT user_id FROM public.forum_replies WHERE id=$1",
      [entityId],
    );
    if (author.rows[0]) {
      await notifyForumMember(client, {
        recipientId: author.rows[0].user_id, actorId: moderator.user.id, type: "moderation",
        topicId: current.topic_id, replyId: entityType === "reply" ? entityId : null,
        title: "Decisión de moderación sobre tu publicación", body: `Motivo: ${reason}`,
      });
    }
    await client.query("COMMIT");
    return apiJson({ ok: true, entityType, entityId, state: nextState, action });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("Community forum moderation failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible registrar la acción de moderación.", 503);
  } finally { client.release(); }
}
