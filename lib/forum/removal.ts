import "server-only"

import { randomUUID } from "node:crypto"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import { notifyForumMember } from "@/lib/forum/notify"
import { canRemoveForumContent, isForumModeratorRole, resolveRemovalReason } from "@/lib/forum/permissions"

export type ForumRemovalResult =
  | { ok: true }
  | { ok: false; status: 400 | 403 | 404 | 409 | 503; error: string }

type Actor = { id: string; role: string }

/**
 * Marks a topic as removed. The row is kept (moderation_status = 'removed') and
 * the change is recorded in the append-only moderation audit, in the same
 * transaction. Removed content is never returned by the public read APIs.
 */
export async function removeForumTopic(actor: Actor, topicId: string, reasonInput: unknown): Promise<ForumRemovalResult> {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const selected = await client.query(
      `SELECT user_id AS "ownerId", moderation_status AS "moderationStatus"
         FROM public.forum_topics WHERE id = $1 FOR UPDATE`,
      [topicId],
    )
    if (!selected.rowCount) {
      await client.query("ROLLBACK")
      return { ok: false, status: 404, error: "Conversación no encontrada." }
    }
    const { ownerId, moderationStatus } = selected.rows[0] as { ownerId: string; moderationStatus: string }
    if (!canRemoveForumContent({ actorId: actor.id, actorRole: actor.role, ownerId })) {
      await client.query("ROLLBACK")
      return { ok: false, status: 403, error: "No tienes permisos para eliminar esta conversación." }
    }
    const moderatorView = isForumModeratorRole(actor.role)
    if (moderationStatus === "removed" || (moderationStatus === "hidden" && !moderatorView)) {
      await client.query("ROLLBACK")
      return { ok: false, status: 409, error: "Esta conversación ya no está disponible para cambios." }
    }
    const resolved = resolveRemovalReason(reasonInput, actor.id === ownerId)
    if (!resolved.ok) {
      await client.query("ROLLBACK")
      return { ok: false, status: 400, error: resolved.error }
    }
    const reason = resolved.reason

    await client.query(
      `UPDATE public.forum_topics
          SET moderation_status = 'removed', moderated_by = $1, moderated_at = now(), moderation_reason = $2
        WHERE id = $3`,
      [actor.id, reason, topicId],
    )
    await insertRemovalEvent(client, {
      actorId: actor.id,
      entityType: "topic",
      entityId: topicId,
      topicId,
      previousStatus: moderationStatus,
      reason,
    })
    await notifyForumMember(client, {
      recipientId: ownerId, actorId: actor.id, type: "moderation", topicId: topicId, replyId: null,
      title: "Moderación retiró un mensaje tuyo", body: `Motivo: ${reason}`,
    })
    await client.query("COMMIT")
    return { ok: true }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    console.error("Community forum topic removal failed", error instanceof Error ? error.message : "unknown error")
    return { ok: false, status: 503, error: "No fue posible eliminar la conversación. Inténtalo más tarde." }
  } finally {
    client.release()
  }
}

/** Marks one reply as removed, with the same audit guarantees as topics. */
export async function removeForumReply(
  actor: Actor,
  topicId: string,
  replyId: string,
  reasonInput: unknown,
): Promise<ForumRemovalResult> {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const selected = await client.query(
      `SELECT user_id AS "ownerId", moderation_status AS "moderationStatus"
         FROM public.forum_replies WHERE id = $1 AND topic_id = $2 FOR UPDATE`,
      [replyId, topicId],
    )
    if (!selected.rowCount) {
      await client.query("ROLLBACK")
      return { ok: false, status: 404, error: "Respuesta no encontrada." }
    }
    const { ownerId, moderationStatus } = selected.rows[0] as { ownerId: string; moderationStatus: string }
    if (!canRemoveForumContent({ actorId: actor.id, actorRole: actor.role, ownerId })) {
      await client.query("ROLLBACK")
      return { ok: false, status: 403, error: "No tienes permisos para eliminar esta respuesta." }
    }
    const moderatorView = isForumModeratorRole(actor.role)
    if (moderationStatus === "removed" || (moderationStatus === "hidden" && !moderatorView)) {
      await client.query("ROLLBACK")
      return { ok: false, status: 409, error: "Esta respuesta ya no está disponible para cambios." }
    }
    const resolved = resolveRemovalReason(reasonInput, actor.id === ownerId)
    if (!resolved.ok) {
      await client.query("ROLLBACK")
      return { ok: false, status: 400, error: resolved.error }
    }
    const reason = resolved.reason

    await client.query(
      `UPDATE public.forum_replies
          SET moderation_status = 'removed', moderated_by = $1, moderated_at = now(), moderation_reason = $2
        WHERE id = $3`,
      [actor.id, reason, replyId],
    )
    await insertRemovalEvent(client, {
      actorId: actor.id,
      entityType: "reply",
      entityId: replyId,
      topicId,
      previousStatus: moderationStatus,
      reason,
    })
    await notifyForumMember(client, {
      recipientId: ownerId, actorId: actor.id, type: "moderation", topicId: topicId, replyId: replyId,
      title: "Moderación retiró un mensaje tuyo", body: `Motivo: ${reason}`,
    })
    await client.query("COMMIT")
    return { ok: true }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    console.error("Community forum reply removal failed", error instanceof Error ? error.message : "unknown error")
    return { ok: false, status: 503, error: "No fue posible eliminar la respuesta. Inténtalo más tarde." }
  } finally {
    client.release()
  }
}

async function insertRemovalEvent(
  client: PoolClient,
  event: {
    actorId: string
    entityType: "topic" | "reply"
    entityId: string
    topicId: string
    previousStatus: string
    reason: string
  },
) {
  // Status-specific columns are null for removals; 0018 relaxed them for this use.
  await client.query(
    `INSERT INTO public.forum_moderation_events
       (id, actor_user_id, entity_type, entity_id, topic_id, action,
        previous_state, new_state, reason)
     VALUES ($1, $2, $3, $4, $5, 'removed', $6::jsonb, $7::jsonb, $8)`,
    [
      randomUUID(),
      event.actorId,
      event.entityType,
      event.entityId,
      event.topicId,
      JSON.stringify({ moderationStatus: event.previousStatus }),
      JSON.stringify({ moderationStatus: "removed" }),
      event.reason,
    ],
  )
}
