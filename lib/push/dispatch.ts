import { buildPushPayload, validateVapidConfig, type VapidConfig } from "./vapid-gate.ts";
import {
  assertPushPayloadFitsEncryption,
  sendWebPushNotification,
  vapidConfigFromEnv,
  WEB_PUSH_CLIENT_LIMITS,
} from "./web-push.ts";
import type { NotificationType } from "../notifications/preferences.ts";

/**
 * Despachador de Web Push para avisos del foro.
 *
 * - Mismo patrón que el outbox de correo: reclama con FOR UPDATE SKIP LOCKED y
 *   lease de 15 min, reintenta hasta MAX_NOTIFICATION_PUSH_ATTEMPTS y nunca
 *   marca 'sent' sin una respuesta 2xx del servicio push.
 * - Sin VAPID válido no reclama ni envía: devuelve configured=false y el
 *   número de avisos en cola.
 * - Suscripciones con 404/410 se desactivan (disabled_at) y, si todas la
 *   persona las perdió, el aviso queda 'skipped_gone'.
 */

export const MAX_NOTIFICATION_PUSH_ATTEMPTS = 3;
const CLAIM_LEASE_MINUTES = 15;
const MAX_ERROR_LENGTH = 300;

export type PushDispatchDb = {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount?: number | null }>;
};

export type PushDispatchResult = {
  configured: boolean;
  queued: number;
  claimed: number;
  sent: number;
  failed: number;
  skippedOptOut: number;
  skippedNoSubscription: number;
  gone: number;
};

type ClaimedPushRow = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  topicId: string | null;
  recipientUserId: string;
  push_enabled: boolean | null;
  push_reply: boolean | null;
  push_accepted: boolean | null;
  push_moderation: boolean | null;
  push_report_resolved: boolean | null;
};

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

function pushTypeEnabled(row: ClaimedPushRow): boolean {
  if (row.push_enabled !== true) return false;
  switch (row.type) {
    case "reply":
      return row.push_reply !== false;
    case "accepted":
      return row.push_accepted !== false;
    case "moderation":
      return row.push_moderation !== false;
    case "report_resolved":
      return row.push_report_resolved !== false;
    default:
      return false;
  }
}

function pushUrlFor(topicId: string | null): string {
  return topicId ? `/foro/${encodeURIComponent(topicId)}` : "/foro/notificaciones";
}

export async function dispatchPendingNotificationPush(
  db: PushDispatchDb,
  options: {
    env?: Record<string, string | undefined>;
    fetcher?: typeof fetch;
    limit?: number;
    config?: VapidConfig;
  } = {},
): Promise<PushDispatchResult> {
  const env = options.env ?? process.env;
  const config = options.config ?? vapidConfigFromEnv(env);
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const result: PushDispatchResult = {
    configured: validateVapidConfig(config).ready,
    queued: 0,
    claimed: 0,
    sent: 0,
    failed: 0,
    skippedOptOut: 0,
    skippedNoSubscription: 0,
    gone: 0,
  };
  if (!result.configured) {
    const pending = await db.query(
      `SELECT count(*)::int AS queued FROM public.forum_notifications
        WHERE push_status IN ('queued', 'failed') AND push_attempts < $1`,
      [MAX_NOTIFICATION_PUSH_ATTEMPTS],
    );
    result.queued = Number(pending.rows[0]?.queued ?? 0);
    return result;
  }

  const claimed = await db.query(
    `UPDATE public.forum_notifications n
        SET push_status = 'sending', push_claimed_at = now(),
            push_attempts = n.push_attempts + 1
      WHERE n.id IN (
        SELECT id FROM public.forum_notifications
         WHERE push_attempts < $2
           AND (push_status IN ('queued', 'failed')
                OR (push_status = 'sending'
                    AND push_claimed_at < now() - ($3 || ' minutes')::interval))
         ORDER BY created_at, id
         LIMIT $1
         FOR UPDATE SKIP LOCKED
      )
      RETURNING n.id, n.notification_type AS type, n.title, n.body,
                n.topic_id AS "topicId", n.recipient_user_id AS "recipientUserId",
                (SELECT p.push_enabled FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS push_enabled,
                (SELECT p.push_reply FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS push_reply,
                (SELECT p.push_accepted FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS push_accepted,
                (SELECT p.push_moderation FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS push_moderation,
                (SELECT p.push_report_resolved FROM public.notification_preferences p WHERE p.user_id = n.recipient_user_id) AS push_report_resolved`,
    [limit, MAX_NOTIFICATION_PUSH_ATTEMPTS, String(CLAIM_LEASE_MINUTES)],
  );
  const rows = claimed.rows as unknown as ClaimedPushRow[];
  result.claimed = rows.length;

  for (const row of rows) {
    if (!pushTypeEnabled(row)) {
      await db.query(
        "UPDATE public.forum_notifications SET push_status = 'skipped_opt_out', push_claimed_at = NULL WHERE id = $1",
        [row.id],
      );
      result.skippedOptOut += 1;
      continue;
    }

    const subscriptions = await db.query(
      `SELECT id, endpoint, p256dh, auth FROM public.web_push_subscriptions
        WHERE user_id = $1 AND disabled_at IS NULL
        ORDER BY created_at
        LIMIT $2`,
      [row.recipientUserId, WEB_PUSH_CLIENT_LIMITS.maxSubscriptionsPerUser],
    );
    const targets = subscriptions.rows as unknown as SubscriptionRow[];
    if (targets.length === 0) {
      await db.query(
        "UPDATE public.forum_notifications SET push_status = 'skipped_no_subscription', push_claimed_at = NULL WHERE id = $1",
        [row.id],
      );
      result.skippedNoSubscription += 1;
      continue;
    }

    let payload: string;
    try {
      payload = buildPushPayload({ title: row.title, body: row.body, url: pushUrlFor(row.topicId) });
      assertPushPayloadFitsEncryption(payload);
    } catch (error) {
      await db.query(
        "UPDATE public.forum_notifications SET push_status = 'failed', push_claimed_at = NULL, push_last_error = $2 WHERE id = $1",
        [row.id, (error instanceof Error ? error.message : "payload inválido").slice(0, MAX_ERROR_LENGTH)],
      );
      result.failed += 1;
      continue;
    }

    let delivered = 0;
    let goneCount = 0;
    let lastError: string | null = null;
    for (const subscription of targets) {
      const outcome = await sendWebPushNotification(
        { endpoint: subscription.endpoint, p256dh: subscription.p256dh, auth: subscription.auth },
        payload,
        { config, fetchImpl: options.fetcher },
      );
      if (outcome.ok) {
        delivered += 1;
        await db.query(
          `UPDATE public.web_push_subscriptions
              SET last_success_at = now(), failure_count = 0, updated_at = now()
            WHERE id = $1`,
          [subscription.id],
        );
      } else if (outcome.gone) {
        goneCount += 1;
        await db.query(
          `UPDATE public.web_push_subscriptions
              SET disabled_at = now(), last_failure_at = now(),
                  failure_count = failure_count + 1, updated_at = now()
            WHERE id = $1`,
          [subscription.id],
        );
      } else {
        lastError = outcome.error ?? "envío fallido";
        await db.query(
          `UPDATE public.web_push_subscriptions
              SET last_failure_at = now(), failure_count = failure_count + 1, updated_at = now()
            WHERE id = $1`,
          [subscription.id],
        );
      }
    }

    if (delivered > 0) {
      await db.query(
        `UPDATE public.forum_notifications
            SET push_status = 'sent', push_sent_at = now(), push_claimed_at = NULL, push_last_error = NULL
          WHERE id = $1`,
        [row.id],
      );
      result.sent += 1;
    } else if (goneCount === targets.length) {
      await db.query(
        `UPDATE public.forum_notifications
            SET push_status = 'skipped_gone', push_claimed_at = NULL, push_last_error = $2
          WHERE id = $1`,
        [row.id, (lastError ?? "todas las suscripciones expiraron").slice(0, MAX_ERROR_LENGTH)],
      );
      result.gone += 1;
    } else {
      await db.query(
        `UPDATE public.forum_notifications
            SET push_status = 'failed', push_claimed_at = NULL, push_last_error = $2
          WHERE id = $1`,
        [row.id, (lastError ?? "envío fallido").slice(0, MAX_ERROR_LENGTH)],
      );
      result.failed += 1;
    }
  }

  return result;
}
