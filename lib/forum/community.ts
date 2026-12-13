/**
 * Operaciones comunitarias del foro sobre PostgreSQL: edición versionada,
 * respuesta aceptada, fijado, seguimiento, participación, sanciones y lectura
 * de historial, citas, etiquetas y datos propios.
 */
import "server-only"

import { randomUUID } from "node:crypto"
import type { PoolClient } from "pg"
import { pool } from "@/lib/db"
import { contentSha256, type CitationSource } from "@/lib/forum/content"
import { notifyForumMember } from "@/lib/forum/notify"
import { isForumModeratorRole } from "@/lib/forum/permissions"
import { FORUM_LIMITS } from "@/lib/forum/policy"
import { getMemberStanding, writeDenial } from "@/lib/forum/standing"

export type ForumError = { ok: false; status: 400 | 403 | 404 | 409 | 429 | 503; error: string }
export type ForumResult<T extends object = object> = ({ ok: true } & T) | ForumError

const fail = (status: ForumError["status"], error: string): ForumError => ({ ok: false, status, error })

/** Ejecuta una operación en transacción; un resultado con ok:false revierte. */
async function transaction<T extends object>(label: string, work: (client: PoolClient) => Promise<ForumResult<T>>): Promise<ForumResult<T>> {
  let client: PoolClient | undefined
  try {
    client = await pool.connect()
    await client.query("BEGIN")
    const result = await work(client)
    await client.query(result.ok ? "COMMIT" : "ROLLBACK")
    return result
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => undefined)
    console.error(`Community forum ${label} failed`, error instanceof Error ? error.message : "unknown error")
    return fail(503, "El foro no pudo completar la operación. Inténtalo más tarde.")
  } finally {
    client?.release()
  }
}

type TopicRow = { id: string; ownerId: string; title: string; body: string; kind: string; status: string; version: number }

async function lockVisibleTopic(client: PoolClient, topicId: string): Promise<TopicRow | null> {
  const result = await client.query(
    `SELECT id, user_id AS "ownerId", title, body, kind, status, version
       FROM public.forum_topics WHERE id=$1 AND moderation_status='visible' FOR UPDATE`,
    [topicId],
  )
  return (result.rows[0] as TopicRow | undefined) ?? null
}

async function saveRevision(
  client: PoolClient,
  input: { topicId: string; replyId: string | null; version: number; title: string | null; body: string },
) {
  await client.query(
    `INSERT INTO public.forum_revisions (id, topic_id, reply_id, version, title, body, content_sha256)
     VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,
    [randomUUID(), input.topicId, input.replyId, input.version, input.title, input.body, contentSha256(input.title, input.body)],
  )
}

/** Solo el autor edita. Cada cambio conserva la versión anterior con su huella. */
export function editForumPost(
  actorId: string,
  topicId: string,
  replyId: string | null,
  input: unknown,
): Promise<ForumResult<{ version: number; contentSha256: string }>> {
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {}
  const body = typeof data.body === "string" ? data.body.trim() : ""
  const min = replyId ? FORUM_LIMITS.replyMin : FORUM_LIMITS.topicBodyMin
  const max = replyId ? FORUM_LIMITS.replyMax : FORUM_LIMITS.topicBodyMax
  if (body.length < min || body.length > max) {
    return Promise.resolve(fail(400, `El mensaje debe tener entre ${min} y ${max} caracteres.`))
  }

  return transaction("edit", async (client) => {
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [actorId])
    const denial = writeDenial(await getMemberStanding(actorId, client), body)
    if (denial) return fail(403, denial)
    const topic = await lockVisibleTopic(client, topicId)
    if (!topic) return fail(404, "Conversación no encontrada.")
    if (topic.status !== "open") return fail(409, "Una conversación cerrada no admite ediciones.")

    let current: { ownerId: string; title: string | null; body: string; version: number }
    let title: string | null = null
    if (replyId) {
      const reply = await client.query(
        `SELECT user_id AS "ownerId", body, version FROM public.forum_replies
          WHERE id=$1 AND topic_id=$2 AND moderation_status='visible' FOR UPDATE`,
        [replyId, topicId],
      )
      if (!reply.rowCount) return fail(404, "Respuesta no encontrada.")
      current = { ...(reply.rows[0] as { ownerId: string; body: string; version: number }), title: null }
    } else {
      current = topic
      title = typeof data.title === "string" ? data.title.trim() : topic.title
      if (title.length < FORUM_LIMITS.topicTitleMin || title.length > FORUM_LIMITS.topicTitleMax) {
        return fail(400, `El título debe tener entre ${FORUM_LIMITS.topicTitleMin} y ${FORUM_LIMITS.topicTitleMax} caracteres.`)
      }
    }
    if (current.ownerId !== actorId) return fail(403, "Solo la persona autora puede editar este mensaje.")
    if (current.body === body && current.title === title) return fail(409, "No hay cambios que guardar.")

    const recent = await client.query(
      `SELECT count(*)::int AS total FROM public.forum_revisions rv
         JOIN public.forum_topics t ON t.id = rv.topic_id
         LEFT JOIN public.forum_replies r ON r.id = rv.reply_id
        WHERE rv.version > 1 AND rv.created_at >= now() - interval '1 hour'
          AND CASE WHEN rv.reply_id IS NULL THEN t.user_id ELSE r.user_id END = $1`,
      [actorId],
    )
    if (Number(recent.rows[0]?.total ?? 0) >= FORUM_LIMITS.editsPerHour) return fail(429, "Alcanzaste el límite de ediciones por hora.")

    const version = current.version + 1
    await saveRevision(client, { topicId, replyId, version: current.version, title: current.title, body: current.body })
    await saveRevision(client, { topicId, replyId, version, title, body })
    if (replyId) {
      await client.query("UPDATE public.forum_replies SET body=$2, version=$3, edited_at=now() WHERE id=$1", [replyId, body, version])
    } else {
      await client.query("UPDATE public.forum_topics SET title=$2, body=$3, version=$4, edited_at=now() WHERE id=$1", [topicId, title, body, version])
    }
    return { ok: true, version, contentSha256: contentSha256(title, body) }
  })
}

/** La autora de una pregunta (o moderación) marca la respuesta que la resuelve; null la desmarca. */
export function setAcceptedAnswer(
  actor: { id: string; role: string },
  topicId: string,
  replyId: string | null,
): Promise<ForumResult<{ acceptedReplyId: string | null }>> {
  return transaction("accept", async (client) => {
    const topic = await lockVisibleTopic(client, topicId)
    if (!topic) return fail(404, "Conversación no encontrada.")
    if (topic.kind !== "question") return fail(409, "Solo las preguntas admiten respuesta aceptada.")
    if (topic.ownerId !== actor.id && !isForumModeratorRole(actor.role)) {
      return fail(403, "Solo quien hizo la pregunta o moderación puede marcar la respuesta.")
    }
    let replyOwner: string | null = null
    if (replyId) {
      const reply = await client.query(
        `SELECT user_id AS "ownerId" FROM public.forum_replies WHERE id=$1 AND topic_id=$2 AND moderation_status='visible'`,
        [replyId, topicId],
      )
      if (!reply.rowCount) return fail(404, "Respuesta no encontrada.")
      replyOwner = reply.rows[0].ownerId as string
    }
    await client.query("UPDATE public.forum_topics SET accepted_reply_id=$2 WHERE id=$1", [topicId, replyId])
    if (replyOwner) {
      await notifyForumMember(client, {
        recipientId: replyOwner,
        actorId: actor.id,
        type: "accepted",
        topicId,
        replyId,
        title: `Respuesta aceptada: ${topic.title}`,
        body: "Tu respuesta fue marcada como solución.",
      })
    }
    return { ok: true, acceptedReplyId: replyId }
  })
}

export function setTopicPinned(
  actor: { id: string; role: string },
  topicId: string,
  input: unknown,
): Promise<ForumResult<{ pinned: boolean }>> {
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {}
  const reason = typeof data.reason === "string" ? data.reason.trim() : ""
  if (!isForumModeratorRole(actor.role)) return Promise.resolve(fail(403, "No tienes permisos de moderación."))
  if (typeof data.pinned !== "boolean") return Promise.resolve(fail(400, "Indica si la conversación queda fijada."))
  if (reason.length < FORUM_LIMITS.moderationNoteMin || reason.length > FORUM_LIMITS.moderationNoteMax) {
    return Promise.resolve(fail(400, "Indica una justificación de 10 a 1000 caracteres."))
  }
  const pinned = data.pinned
  return transaction("pin", async (client) => {
    const current = await client.query("SELECT pinned_at FROM public.forum_topics WHERE id=$1 FOR UPDATE", [topicId])
    if (!current.rowCount) return fail(404, "Conversación no encontrada.")
    const wasPinned = current.rows[0].pinned_at !== null
    if (wasPinned === pinned) return fail(409, "La conversación ya tiene ese estado.")
    await client.query("UPDATE public.forum_topics SET pinned_at = CASE WHEN $2::boolean THEN now() END WHERE id=$1", [topicId, pinned])
    await client.query(
      `INSERT INTO public.forum_moderation_events
         (id, actor_user_id, entity_type, entity_id, topic_id, action, previous_state, new_state, reason)
       VALUES ($1,$2,'topic',$3,$3,'state_changed',$4::jsonb,$5::jsonb,$6)`,
      [randomUUID(), actor.id, topicId, JSON.stringify({ pinned: wasPinned }), JSON.stringify({ pinned }), reason],
    )
    return { ok: true, pinned }
  })
}

/** Guardar (marcador privado) y seguir (avisos de nuevas respuestas). */
export function setTopicSubscription(
  userId: string,
  topicId: string,
  input: unknown,
): Promise<ForumResult<{ bookmarked: boolean; following: boolean }>> {
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {}
  const { bookmarked, following } = data
  if (typeof bookmarked !== "boolean" && typeof following !== "boolean") {
    return Promise.resolve(fail(400, "Indica bookmarked o following."))
  }
  return transaction("subscription", async (client) => {
    if (!(await lockVisibleTopic(client, topicId))) return fail(404, "Conversación no encontrada.")
    for (const [wanted, table] of [[bookmarked, "public.forum_bookmarks"], [following, "public.forum_follows"]] as const) {
      if (wanted === true) {
        await client.query(`INSERT INTO ${table} (user_id, topic_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [userId, topicId])
      } else if (wanted === false) {
        await client.query(`DELETE FROM ${table} WHERE user_id=$1 AND topic_id=$2`, [userId, topicId])
      }
    }
    const state = await client.query(
      `SELECT EXISTS (SELECT 1 FROM public.forum_bookmarks WHERE user_id=$1 AND topic_id=$2) AS bookmarked,
              EXISTS (SELECT 1 FROM public.forum_follows WHERE user_id=$1 AND topic_id=$2) AS following`,
      [userId, topicId],
    )
    return { ok: true, ...(state.rows[0] as { bookmarked: boolean; following: boolean }) }
  })
}

/** Voto único (modificable) en la encuesta, o confirmación de asistencia a un evento. */
export function participateInTopic(userId: string, topicId: string, input: unknown): Promise<ForumResult> {
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {}
  return transaction("participation", async (client) => {
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [userId])
    const denial = writeDenial(await getMemberStanding(userId, client), "")
    if (denial) return fail(403, denial)
    const topic = await lockVisibleTopic(client, topicId)
    if (!topic) return fail(404, "Conversación no encontrada.")
    if (topic.status !== "open") return fail(409, "La conversación está cerrada.")

    if (typeof data.optionId === "string") {
      const option = await client.query("SELECT id FROM public.forum_poll_options WHERE id=$1 AND topic_id=$2", [data.optionId, topicId])
      if (!option.rowCount) return fail(404, "Opción no encontrada.")
      await client.query(
        `INSERT INTO public.forum_poll_votes (user_id, topic_id, option_id) VALUES ($1,$2,$3)
         ON CONFLICT (user_id, topic_id) DO UPDATE SET option_id = EXCLUDED.option_id, created_at = now()`,
        [userId, topicId, data.optionId],
      )
      return { ok: true }
    }
    if (typeof data.attending === "boolean") {
      if (topic.kind !== "event") return fail(409, "Esta conversación no es un evento.")
      await client.query(
        data.attending
          ? "INSERT INTO public.forum_event_rsvps (user_id, topic_id) VALUES ($1,$2) ON CONFLICT DO NOTHING"
          : "DELETE FROM public.forum_event_rsvps WHERE user_id=$1 AND topic_id=$2",
        [userId, topicId],
      )
      return { ok: true }
    }
    return fail(400, "Indica optionId o attending.")
  })
}

/** Silencia por correo (visible solo para quien modera) o levanta la sanción activa. */
export function manageSanction(actor: { id: string; role: string }, input: unknown): Promise<ForumResult<{ silencedUntil: string | null }>> {
  const data = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {}
  if (actor.role !== "admin" && actor.role !== "editor") return Promise.resolve(fail(403, "Silenciar requiere rol admin o editor."))
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : ""
  if (!email || email.length > 320) return Promise.resolve(fail(400, "Indica el correo de la cuenta."))
  const lift = data.action === "lift"
  const days = Number(data.days)
  const reason = typeof data.reason === "string" ? data.reason.trim() : ""
  if (!lift) {
    if (!Number.isInteger(days) || days < 1 || days > FORUM_LIMITS.sanctionMaxDays) {
      return Promise.resolve(fail(400, `La duración va de 1 a ${FORUM_LIMITS.sanctionMaxDays} días.`))
    }
    if (reason.length < FORUM_LIMITS.moderationNoteMin || reason.length > FORUM_LIMITS.moderationNoteMax) {
      return Promise.resolve(fail(400, "Indica una justificación de 10 a 1000 caracteres."))
    }
  }
  return transaction("sanction", async (client) => {
    const target = await client.query('SELECT id, role FROM public."user" WHERE lower(email)=$1 FOR UPDATE', [email])
    if (!target.rowCount) return fail(404, "Cuenta no encontrada.")
    const { id, role } = target.rows[0] as { id: string; role: string }
    if (id === actor.id || isForumModeratorRole(role)) return fail(409, "No se puede silenciar a una cuenta de moderación.")
    const lifted = await client.query(
      "UPDATE public.forum_sanctions SET lifted_at=now(), lifted_by=$2 WHERE user_id=$1 AND lifted_at IS NULL AND expires_at > now()",
      [id, actor.id],
    )
    if (lift) return lifted.rowCount ? { ok: true, silencedUntil: null } : fail(409, "La cuenta no está silenciada.")
    const inserted = await client.query(
      `INSERT INTO public.forum_sanctions (id, user_id, reason, created_by, expires_at)
       VALUES ($1,$2,$3,$4, now() + make_interval(days => $5)) RETURNING expires_at`,
      [randomUUID(), id, reason, actor.id, days],
    )
    return { ok: true, silencedUntil: new Date(inserted.rows[0].expires_at as string).toISOString() }
  })
}

export async function listRevisions(topicId: string, replyId: string | null) {
  const visible = await pool.query(
    replyId
      ? `SELECT 1 FROM public.forum_replies r JOIN public.forum_topics t ON t.id = r.topic_id
          WHERE t.id=$1 AND r.id=$2 AND t.moderation_status='visible' AND r.moderation_status='visible'`
      : "SELECT 1 FROM public.forum_topics WHERE id=$1 AND moderation_status='visible'",
    replyId ? [topicId, replyId] : [topicId],
  )
  if (!visible.rowCount) return null
  const result = await pool.query(
    `SELECT version, title, body, content_sha256 AS "contentSha256", created_at AS "createdAt"
       FROM public.forum_revisions
      WHERE topic_id=$1 AND reply_id IS NOT DISTINCT FROM $2
      ORDER BY version DESC LIMIT 50`,
    [topicId, replyId],
  )
  return result.rows
}

export async function getCitationSource(topicId: string, url: string): Promise<CitationSource | null> {
  const result = await pool.query(
    `SELECT t.id, t.title, t.body, u.name AS "authorName", t.created_at AS "createdAt",
            t.edited_at AS "updatedAt", t.version, t.license, t.external_doi AS "externalDoi"
       FROM public.forum_topics t JOIN public."user" u ON u.id = t.user_id
      WHERE t.id=$1 AND t.moderation_status='visible'`,
    [topicId],
  )
  const row = result.rows[0]
  if (!row) return null
  return {
    id: row.id,
    title: row.title,
    authorName: row.authorName,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
    version: row.version,
    license: row.license,
    externalDoi: row.externalDoi,
    contentSha256: contentSha256(row.title, row.body),
    url,
  }
}

export async function listPopularTags() {
  const result = await pool.query(
    `SELECT tag, count(*)::int AS total
       FROM public.forum_topics t CROSS JOIN LATERAL unnest(t.tags) AS tag
      WHERE t.moderation_status='visible'
      GROUP BY tag ORDER BY total DESC, tag ASC LIMIT 30`,
  )
  return result.rows as { tag: string; total: number }[]
}

/** Aportaciones de 30 días: reacciones recibidas y soluciones aceptadas. Sin identificadores de cuenta. */
export async function listTopContributors() {
  const result = await pool.query(
    `WITH likes AS (
       SELECT CASE WHEN fr.reply_id IS NULL THEN t.user_id ELSE r.user_id END AS user_id, count(*)::int AS total
         FROM public.forum_reactions fr
         JOIN public.forum_topics t ON t.id = fr.topic_id AND t.moderation_status='visible'
         LEFT JOIN public.forum_replies r ON r.id = fr.reply_id
        WHERE fr.created_at >= now() - interval '30 days'
          AND (fr.reply_id IS NULL OR r.moderation_status='visible')
          AND fr.user_id <> CASE WHEN fr.reply_id IS NULL THEN t.user_id ELSE r.user_id END
        GROUP BY 1),
     solved AS (
       SELECT r.user_id, count(*)::int AS total
         FROM public.forum_topics t JOIN public.forum_replies r ON r.id = t.accepted_reply_id
        WHERE t.moderation_status='visible' AND r.moderation_status='visible'
          AND r.user_id <> t.user_id AND r.created_at >= now() - interval '30 days'
        GROUP BY 1)
     SELECT u.name, coalesce(l.total,0) AS "likesReceived", coalesce(s.total,0) AS "acceptedAnswers",
            coalesce(l.total,0) + 5 * coalesce(s.total,0) AS score
       FROM public."user" u
       LEFT JOIN likes l ON l.user_id = u.id
       LEFT JOIN solved s ON s.user_id = u.id
      WHERE coalesce(l.total,0) + coalesce(s.total,0) > 0
      ORDER BY score DESC, u.name ASC LIMIT 10`,
  )
  return result.rows as { name: string; likesReceived: number; acceptedAnswers: number; score: number }[]
}

/** Copia de la actividad propia en el foro. No incluye datos de otras personas. */
export async function exportOwnForumData(userId: string) {
  const queries = {
    topics: `SELECT id, title, body, category, kind, tags, license, external_doi, status, moderation_status, version, created_at, edited_at FROM public.forum_topics WHERE user_id=$1 ORDER BY created_at`,
    replies: `SELECT id, topic_id, parent_reply_id, body, moderation_status, version, created_at, edited_at FROM public.forum_replies WHERE user_id=$1 ORDER BY created_at`,
    reactions: `SELECT topic_id, reply_id, created_at FROM public.forum_reactions WHERE user_id=$1 ORDER BY created_at`,
    bookmarks: `SELECT topic_id, created_at FROM public.forum_bookmarks WHERE user_id=$1 ORDER BY created_at`,
    follows: `SELECT topic_id, created_at FROM public.forum_follows WHERE user_id=$1 ORDER BY created_at`,
    pollVotes: `SELECT topic_id, option_id, created_at FROM public.forum_poll_votes WHERE user_id=$1 ORDER BY created_at`,
    eventRsvps: `SELECT topic_id, created_at FROM public.forum_event_rsvps WHERE user_id=$1 ORDER BY created_at`,
    reports: `SELECT target_type, target_id, reason, details, status, created_at FROM public.forum_reports WHERE reporter_user_id=$1 ORDER BY created_at`,
    attachments: `SELECT id, topic_id, reply_id, filename, mime_type, byte_size, sha256, created_at FROM public.forum_attachments WHERE user_id=$1 ORDER BY created_at`,
  }
  const data: Record<string, unknown[]> = {}
  for (const [key, sql] of Object.entries(queries)) data[key] = (await pool.query(sql, [userId])).rows
  return data
}
