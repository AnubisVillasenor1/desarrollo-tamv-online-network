import "server-only"

import { randomUUID } from "node:crypto"

type Queryable = {
  query: (sql: string, values?: unknown[]) => Promise<{ rowCount?: number | null }>
}

export type ForumNotificationType = "reply" | "report_resolved" | "moderation" | "accepted"

/**
 * Inserta un aviso privado dentro de la transacción del llamador.
 * Nunca avisa a quien actúa.
 *
 * Preferencias (migración 0048, lib/notifications/preferences.ts):
 * - in_app_enabled=false suprime reply/accepted; moderation/report_resolved
 *   siempre se crean (decisiones sobre la cuenta/contenido de la persona).
 * - El correo solo se encola (email_status='queued') con opt-in general y
 *   del tipo, y correo verificado. El envío real lo hace el despachador
 *   fuera de esta transacción (lib/notifications/dispatch.ts): enviar dentro
 *   de la transacción podría mandar el correo y luego hacer rollback.
 * - Sin fila de preferencias rigen los defaults: in-app sí, correo no y push no.
 * - El push solo se encola (push_status='queued') con opt-in push_enabled y
 *   del tipo; el envío real lo hace lib/push/dispatch.ts fuera de esta
 *   transacción y exige suscripciones Web Push activas.
 *
 * Devuelve true si se creó la notificación (false: actor=destinatario,
 * suprimida por preferencias, destinatario inexistente o duplicada por el
 * índice único de reply_id).
 */
export async function notifyForumMember(
  client: Queryable,
  input: {
    recipientId: string
    actorId: string
    type: ForumNotificationType
    topicId: string
    replyId?: string | null
    title: string
    body: string
  },
): Promise<boolean> {
  if (input.recipientId === input.actorId) return false
  const title = input.title.trim().slice(0, 180) || "Notificación de TAMV"
  const body = input.body.trim().slice(0, 500) || "Tienes una notificación nueva."
  const result = await client.query(
    `INSERT INTO public.forum_notifications
       (id, recipient_user_id, actor_user_id, notification_type, topic_id, reply_id, title, body, email_status, push_status)
     SELECT $1, u.id, $3, $4, $5, $6, $7, $8,
            CASE
              WHEN u."emailVerified"
               AND coalesce(p.email_enabled, false)
               AND CASE $4
                     WHEN 'reply' THEN coalesce(p.email_reply, true)
                     WHEN 'accepted' THEN coalesce(p.email_accepted, true)
                     WHEN 'moderation' THEN coalesce(p.email_moderation, true)
                     WHEN 'report_resolved' THEN coalesce(p.email_report_resolved, true)
                     ELSE false
                   END
              THEN 'queued'
              ELSE 'not_requested'
            END,
            CASE
              WHEN coalesce(p.push_enabled, false)
               AND CASE $4
                     WHEN 'reply' THEN coalesce(p.push_reply, true)
                     WHEN 'accepted' THEN coalesce(p.push_accepted, true)
                     WHEN 'moderation' THEN coalesce(p.push_moderation, true)
                     WHEN 'report_resolved' THEN coalesce(p.push_report_resolved, true)
                     ELSE false
                   END
              THEN 'queued'
              ELSE 'not_requested'
            END
       FROM public."user" u
       LEFT JOIN public.notification_preferences p ON p.user_id = u.id
      WHERE u.id = $2
        AND ($4 IN ('moderation', 'report_resolved') OR coalesce(p.in_app_enabled, true))
     ON CONFLICT DO NOTHING`,
    [
      randomUUID(),
      input.recipientId,
      input.actorId,
      input.type,
      input.topicId,
      input.replyId ?? null,
      title,
      body,
    ],
  )
  return (result.rowCount ?? 0) > 0
}
