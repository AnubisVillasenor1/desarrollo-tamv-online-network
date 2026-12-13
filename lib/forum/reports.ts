import "server-only"

import { randomUUID } from "node:crypto"
import { pool } from "@/lib/db"
import { notifyForumMember } from "@/lib/forum/notify"
import { isForumModeratorRole } from "@/lib/forum/permissions"
import { FORUM_LIMITS, isForumReportReason, sanitizeForumText } from "@/lib/forum/policy"
import { UUID_PATTERN } from "../validation/uuid.ts"

export type ForumReportError = { ok: false; status: 400 | 401 | 403 | 404 | 409 | 429 | 503; error: string }

type Actor = { id: string; role: string }

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

/**
 * Records a report on a visible topic or reply. The content is not changed; the
 * report waits in the moderation queue. A user may report the same target once
 * while the report is open (enforced by a partial unique index).
 */
export async function createForumReport(
  reporterId: string,
  input: unknown,
): Promise<{ ok: true; id: string } | ForumReportError> {
  const data = asRecord(input)
  if (!data) return { ok: false, status: 400, error: "Solicitud no válida." }
  const targetType = data.targetType
  const targetId = typeof data.targetId === "string" ? data.targetId : ""
  if ((targetType !== "topic" && targetType !== "reply") || !UUID_PATTERN.test(targetId)) {
    return { ok: false, status: 400, error: "Contenido a reportar no válido." }
  }
  if (!isForumReportReason(data.reason)) return { ok: false, status: 400, error: "Elige un motivo de reporte válido." }
  const rawDetails = typeof data.details === "string" ? sanitizeForumText(data.details) : ""
  if (rawDetails.length > FORUM_LIMITS.reportDetailsMax) {
    return { ok: false, status: 400, error: `El detalle no puede superar ${FORUM_LIMITS.reportDetailsMax} caracteres.` }
  }
  const details = rawDetails.length > 0 ? rawDetails : null

  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query('SELECT id FROM public."user" WHERE id=$1 FOR UPDATE', [reporterId])
    const recent = await client.query(
      "SELECT count(*)::int AS total FROM public.forum_reports WHERE reporter_user_id=$1 AND created_at >= now() - interval '1 hour'",
      [reporterId],
    )
    if (Number(recent.rows[0]?.total ?? 0) >= FORUM_LIMITS.reportsPerHour) {
      await client.query("ROLLBACK")
      return { ok: false, status: 429, error: `Alcanzaste el límite de ${FORUM_LIMITS.reportsPerHour} reportes por hora.` }
    }

    // Only visible content can be reported. Hidden or removed content answers 404,
    // so the endpoint does not reveal the moderation state of other users' posts.
    const target = targetType === "topic"
      ? await client.query(
          "SELECT id AS \"topicId\", user_id AS \"ownerId\" FROM public.forum_topics WHERE id=$1 AND moderation_status='visible'",
          [targetId],
        )
      : await client.query(
          `SELECT r.topic_id AS "topicId", r.user_id AS "ownerId"
             FROM public.forum_replies r
             JOIN public.forum_topics t ON t.id = r.topic_id
            WHERE r.id=$1 AND r.moderation_status='visible' AND t.moderation_status='visible'`,
          [targetId],
        )
    if (!target.rowCount) {
      await client.query("ROLLBACK")
      return { ok: false, status: 404, error: "Contenido no encontrado." }
    }
    const { topicId, ownerId } = target.rows[0] as { topicId: string; ownerId: string }
    if (ownerId === reporterId) {
      await client.query("ROLLBACK")
      return { ok: false, status: 400, error: "No puedes reportar tu propio contenido." }
    }

    const id = randomUUID()
    try {
      await client.query(
        `INSERT INTO public.forum_reports (id, reporter_user_id, target_type, target_id, topic_id, reason, details)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [id, reporterId, targetType, targetId, topicId, data.reason, details],
      )
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined)
      if ((error as { code?: string })?.code === "23505") {
        return { ok: false, status: 409, error: "Ya tienes un reporte abierto para este contenido." }
      }
      throw error
    }
    await client.query("COMMIT")
    return { ok: true, id }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    console.error("Community forum report create failed", error instanceof Error ? error.message : "unknown error")
    return { ok: false, status: 503, error: "No fue posible enviar el reporte. Inténtalo más tarde." }
  } finally {
    client.release()
  }
}

export type OpenForumReport = {
  id: string
  targetType: "topic" | "reply"
  targetId: string
  topicId: string
  reason: string
  details: string | null
  createdAt: string
  excerpt: string | null
  targetStatus: string | null
  openReportCount: number
}

/** Moderator queue of open reports. The reporter's identity is not returned. */
export async function listOpenForumReports(actor: Actor): Promise<{ ok: true; reports: OpenForumReport[] } | ForumReportError> {
  if (!isForumModeratorRole(actor.role)) return { ok: false, status: 403, error: "No tienes permisos de moderación." }
  try {
    const result = await pool.query(
      `SELECT r.id, r.target_type AS "targetType", r.target_id AS "targetId", r.topic_id AS "topicId",
              r.reason, r.details, r.created_at AS "createdAt",
              left(COALESCE(t.body, rp.body), 400) AS excerpt,
              COALESCE(t.moderation_status, rp.moderation_status) AS "targetStatus",
              (SELECT count(*)::int FROM public.forum_reports x
                WHERE x.target_type = r.target_type AND x.target_id = r.target_id AND x.status = 'open') AS "openReportCount"
         FROM public.forum_reports r
         LEFT JOIN public.forum_topics t ON r.target_type = 'topic' AND t.id = r.target_id
         LEFT JOIN public.forum_replies rp ON r.target_type = 'reply' AND rp.id = r.target_id
        WHERE r.status = 'open'
        ORDER BY r.created_at ASC, r.id ASC
        LIMIT 100`,
    )
    return { ok: true, reports: result.rows as OpenForumReport[] }
  } catch (error) {
    console.error("Community forum report list failed", error instanceof Error ? error.message : "unknown error")
    return { ok: false, status: 503, error: "La cola de reportes no está disponible temporalmente." }
  }
}

/**
 * Resolves an open report. "dismiss" closes this report only. "hide" hides the
 * reported content, closes every open report on it, and writes the moderation
 * audit event in the same transaction. The moderator must give a reason.
 */
export async function resolveForumReport(
  actor: Actor,
  reportId: string,
  input: unknown,
): Promise<{ ok: true; status: "dismissed" | "actioned" } | ForumReportError> {
  if (!isForumModeratorRole(actor.role)) return { ok: false, status: 403, error: "No tienes permisos de moderación." }
  if (!UUID_PATTERN.test(reportId)) return { ok: false, status: 404, error: "Reporte no encontrado." }
  const data = asRecord(input)
  const action = data?.action
  if (action !== "dismiss" && action !== "hide") return { ok: false, status: 400, error: "Acción no válida." }
  const note = typeof data?.note === "string" ? sanitizeForumText(data.note) : ""
  if (note.length > FORUM_LIMITS.moderationNoteMax) {
    return { ok: false, status: 400, error: `La nota no puede superar ${FORUM_LIMITS.moderationNoteMax} caracteres.` }
  }
  if (action === "hide" && note.length < FORUM_LIMITS.moderationNoteMin) {
    return { ok: false, status: 400, error: `Ocultar contenido requiere un motivo de al menos ${FORUM_LIMITS.moderationNoteMin} caracteres.` }
  }

  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const report = await client.query(
      `SELECT target_type AS "targetType", target_id AS "targetId", topic_id AS "topicId", status
         FROM public.forum_reports WHERE id=$1 FOR UPDATE`,
      [reportId],
    )
    if (!report.rowCount) {
      await client.query("ROLLBACK")
      return { ok: false, status: 404, error: "Reporte no encontrado." }
    }
    const { targetType, targetId, topicId, status } = report.rows[0] as {
      targetType: "topic" | "reply"; targetId: string; topicId: string; status: string
    }
    if (status !== "open") {
      await client.query("ROLLBACK")
      return { ok: false, status: 409, error: "Este reporte ya fue resuelto." }
    }

    if (action === "hide") {
      const table = targetType === "topic" ? "public.forum_topics" : "public.forum_replies"
      const updated = await client.query(
        `UPDATE ${table}
            SET moderation_status = 'hidden', moderated_by = $1, moderated_at = now(), moderation_reason = $2
          WHERE id = $3 AND moderation_status = 'visible'`,
        [actor.id, note, targetId],
      )
      if (!updated.rowCount) {
        await client.query("ROLLBACK")
        return { ok: false, status: 409, error: "El contenido ya no está visible. Descarta el reporte o revisa su estado." }
      }
      await client.query(
        `INSERT INTO public.forum_moderation_events
           (id, actor_user_id, entity_type, entity_id, topic_id, action, previous_state, new_state, reason)
         VALUES ($1,$2,$3,$4,$5,'hidden',$6::jsonb,$7::jsonb,$8)`,
        [
          randomUUID(),
          actor.id,
          targetType,
          targetId,
          topicId,
          JSON.stringify({ moderation_status: "visible" }),
          JSON.stringify({ moderation_status: "hidden" }),
          note,
        ],
      )
      const author = await client.query(`SELECT user_id AS "userId" FROM ${table} WHERE id = $1`, [targetId])
      const reporters = await client.query(
        `SELECT reporter_user_id AS "userId" FROM public.forum_reports WHERE target_type = $1 AND target_id = $2 AND status = 'open'`,
        [targetType, targetId],
      )
      const replyId = targetType === "reply" ? targetId : null
      if (author.rows[0]) {
        await notifyForumMember(client, {
          recipientId: author.rows[0].userId, actorId: actor.id, type: "moderation", topicId, replyId,
          title: "Moderación ocultó un mensaje tuyo", body: `Motivo: ${note}`,
        })
      }
      for (const reporter of reporters.rows) {
        await notifyForumMember(client, {
          recipientId: reporter.userId, actorId: actor.id, type: "report_resolved", topicId, replyId,
          title: "Tu reporte fue atendido", body: "Moderación revisó el contenido que reportaste y lo ocultó.",
        })
      }
      await client.query(
        `UPDATE public.forum_reports
            SET status = 'actioned', resolved_by = $1, resolved_at = now(), resolution_note = $2
          WHERE target_type = $3 AND target_id = $4 AND status = 'open'`,
        [actor.id, note, targetType, targetId],
      )
      await client.query("COMMIT")
      return { ok: true, status: "actioned" }
    }

    await client.query(
      `UPDATE public.forum_reports
          SET status = 'dismissed', resolved_by = $1, resolved_at = now(), resolution_note = $2
        WHERE id = $3`,
      [actor.id, note.length > 0 ? note : null, reportId],
    )
    const dismissed = await client.query(`SELECT reporter_user_id AS "userId" FROM public.forum_reports WHERE id = $1`, [reportId])
    if (dismissed.rows[0]) {
      await notifyForumMember(client, {
        recipientId: dismissed.rows[0].userId, actorId: actor.id, type: "report_resolved", topicId,
        title: "Tu reporte fue revisado", body: "Moderación revisó el contenido y decidió mantenerlo visible.",
      })
    }
    await client.query("COMMIT")
    return { ok: true, status: "dismissed" }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    console.error("Community forum report resolution failed", error instanceof Error ? error.message : "unknown error")
    return { ok: false, status: 503, error: "No fue posible resolver el reporte. Inténtalo más tarde." }
  } finally {
    client.release()
  }
}
