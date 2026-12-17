import {
  isNotificationMailConfigured,
  sendNotificationMail,
  type NotificationMailEnvironment,
} from "../email/notification-mail.ts"
import {
  preferencesFromRow,
  shouldQueueNotificationEmail,
  type NotificationType,
} from "./preferences.ts"

/**
 * Despachador del outbox de correo de notificaciones.
 *
 * - Reclama filas con FOR UPDATE SKIP LOCKED (varios despachadores pueden
 *   correr a la vez sin duplicar) y marca 'sending' con lease: una fila
 *   'sending' abandonada >15 min vuelve a ser reclamable.
 * - Fail-closed sin configuración Resend: no reclama ni marca nada como
 *   enviado; devuelve configured=false y el conteo en cola para que el
 *   llamador declare el estado (p. ej. 503 en el cron). Cuando exista la
 *   configuración, la cola se drena sin perder avisos.
 * - Re-verifica al enviar: correo verificado y preferencias vigentes (un
 *   opt-out posterior al encolado se honra: skipped_opt_out).
 * - Reintentos acotados: máximo MAX_ATTEMPTS; después queda 'failed' con el
 *   último error declarado, visible para auditoría.
 */

export const MAX_NOTIFICATION_EMAIL_ATTEMPTS = 3
const CLAIM_LEASE_MINUTES = 15

export type DispatchDb = {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>
}

export type DispatchResult = {
  configured: boolean
  queued: number
  claimed: number
  sent: number
  failed: number
  skippedOptOut: number
  skippedUnverified: number
}

type ClaimedRow = {
  id: string
  type: NotificationType
  title: string
  body: string
  topicId: string | null
  email: string
  emailVerified: boolean
  in_app_enabled: boolean | null
  email_enabled: boolean | null
  email_reply: boolean | null
  email_accepted: boolean | null
  email_moderation: boolean | null
  email_report_resolved: boolean | null
}

function actionUrlFor(env: NotificationMailEnvironment, topicId: string | null): string | null {
  if (!topicId) return null
  const candidates = [
    env.APP_URL,
    env.BETTER_AUTH_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
  ]
  for (const candidate of candidates) {
    if (!candidate?.trim()) continue
    try {
      const base = new URL(candidate.trim().includes("://") ? candidate.trim() : `https://${candidate.trim()}`)
      if (base.protocol !== "https:" || base.username || base.password) continue
      return new URL(`/foro/${encodeURIComponent(topicId)}`, base.origin).toString()
    } catch {
      // Probar la siguiente fuente de origen configurada.
    }
  }
  return null
}

export async function dispatchPendingNotificationEmails(
  db: DispatchDb,
  options: {
    env?: NotificationMailEnvironment
    fetcher?: typeof fetch
    limit?: number
  } = {},
): Promise<DispatchResult> {
  const env = options.env ?? process.env
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200)
  const result: DispatchResult = {
    configured: isNotificationMailConfigured(env),
    queued: 0,
    claimed: 0,
    sent: 0,
    failed: 0,
    skippedOptOut: 0,
    skippedUnverified: 0,
  }
  if (!result.configured) {
    const pending = await db.query(
      `SELECT count(*)::int AS queued FROM public.forum_notifications
        WHERE email_status IN ('queued', 'failed') AND email_attempts < $1`,
      [MAX_NOTIFICATION_EMAIL_ATTEMPTS],
    )
    result.queued = Number(pending.rows[0]?.queued ?? 0)
    return result
  }

  const claimed = await db.query(
    `UPDATE public.forum_notifications n
        SET email_status = 'sending', email_claimed_at = now(),
            email_attempts = n.email_attempts + 1
      WHERE n.id IN (
        SELECT id FROM public.forum_notifications
         WHERE email_attempts < $2
           AND (email_status IN ('queued', 'failed')
                OR (email_status = 'sending'
                    AND email_claimed_at < now() - ($3 || ' minutes')::interval))
         ORDER BY created_at, id
         LIMIT $1
         FOR UPDATE SKIP LOCKED
      )
      RETURNING n.id, n.notification_type AS type, n.title, n.body,
                n.topic_id AS "topicId",
                (SELECT u.email FROM public."user" u WHERE u.id = n.recipient_user_id) AS email,
                (SELECT u."emailVerified" FROM public."user" u WHERE u.id = n.recipient_user_id) AS "emailVerified",
                (SELECT p.in_app_enabled FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS in_app_enabled,
                (SELECT p.email_enabled FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS email_enabled,
                (SELECT p.email_reply FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS email_reply,
                (SELECT p.email_accepted FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS email_accepted,
                (SELECT p.email_moderation FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS email_moderation,
                (SELECT p.email_report_resolved FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS email_report_resolved`,
    [limit, MAX_NOTIFICATION_EMAIL_ATTEMPTS, String(CLAIM_LEASE_MINUTES)],
  )
  const rows = claimed.rows as unknown as ClaimedRow[]
  result.claimed = rows.length

  for (const row of rows) {
    const preferences = preferencesFromRow(row)
    if (!row.emailVerified) {
      await db.query(
        "UPDATE public.forum_notifications SET email_status = 'skipped_unverified', email_claimed_at = NULL WHERE id = $1",
        [row.id],
      )
      result.skippedUnverified += 1
      continue
    }
    if (!shouldQueueNotificationEmail(preferences, row.type, true)) {
      await db.query(
        "UPDATE public.forum_notifications SET email_status = 'skipped_opt_out', email_claimed_at = NULL WHERE id = $1",
        [row.id],
      )
      result.skippedOptOut += 1
      continue
    }
    try {
      await sendNotificationMail(
        {
          to: row.email,
          title: row.title,
          body: row.body,
          actionUrl: actionUrlFor(env, row.topicId),
          idempotencyKey: row.id,
        },
        env,
        options.fetcher,
      )
      await db.query(
        "UPDATE public.forum_notifications SET email_status = 'sent', email_sent_at = now(), email_claimed_at = NULL, email_last_error = NULL WHERE id = $1",
        [row.id],
      )
      result.sent += 1
    } catch (error) {
      const message = (error instanceof Error ? error.message : "unknown error").slice(0, 300)
      await db.query(
        "UPDATE public.forum_notifications SET email_status = 'failed', email_claimed_at = NULL, email_last_error = $2 WHERE id = $1",
        [row.id, message],
      )
      result.failed += 1
    }
  }
  return result
}
