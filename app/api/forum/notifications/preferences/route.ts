import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { isNotificationMailConfigured } from "@/lib/email/notification-mail";
import {
  mergeNotificationPreferences,
  parseNotificationPreferencePatch,
  preferencesFromRow,
  type NotificationPreferences,
} from "@/lib/notifications/preferences";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const SELECT_PREFERENCES = `SELECT in_app_enabled, email_enabled, email_reply, email_accepted,
       email_moderation, email_report_resolved,
       sound_enabled, sound_social, sound_mensajeria, sound_sistema,
       sound_economia, sound_seguridad
  FROM public.notification_preferences WHERE user_id = $1`;

function payload(preferences: NotificationPreferences) {
  return {
    preferences,
    // Estado declarado, sin valores: si el servidor no tiene Resend
    // configurado, la preferencia se guarda pero el correo no se envía.
    emailDeliveryConfigured: isNotificationMailConfigured(process.env),
  };
}

/** Preferencias propias; sin fila rigen los defaults (in-app sí, correo no). */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-notifications-preferences-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para consultar tus preferencias de notificación.", 401);
  try {
    const result = await pool.query(SELECT_PREFERENCES, [session.user.id]);
    return apiJson(payload(preferencesFromRow(result.rows[0])));
  } catch (error) {
    console.error("Notification preferences read failed", error instanceof Error ? error.message : "unknown error");
    return apiError("Las preferencias de notificación no están disponibles temporalmente.", 503);
  }
}

export async function PATCH(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-notifications-preferences-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para actualizar tus preferencias de notificación.", 401);
  let input: unknown;
  try {
    input = await readJsonBody(request, 4_096);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = parseNotificationPreferencePatch(input);
  if (!parsed.ok) return apiError(parsed.error, 400);
  try {
    const current = await pool.query(SELECT_PREFERENCES, [session.user.id]);
    const next = mergeNotificationPreferences(preferencesFromRow(current.rows[0]), parsed.patch);
    await pool.query(
      `INSERT INTO public.notification_preferences
         (user_id, in_app_enabled, email_enabled, email_reply, email_accepted,
          email_moderation, email_report_resolved,
          sound_enabled, sound_social, sound_mensajeria, sound_sistema,
          sound_economia, sound_seguridad, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())
       ON CONFLICT (user_id) DO UPDATE SET
         in_app_enabled = EXCLUDED.in_app_enabled,
         email_enabled = EXCLUDED.email_enabled,
         email_reply = EXCLUDED.email_reply,
         email_accepted = EXCLUDED.email_accepted,
         email_moderation = EXCLUDED.email_moderation,
         email_report_resolved = EXCLUDED.email_report_resolved,
         sound_enabled = EXCLUDED.sound_enabled,
         sound_social = EXCLUDED.sound_social,
         sound_mensajeria = EXCLUDED.sound_mensajeria,
         sound_sistema = EXCLUDED.sound_sistema,
         sound_economia = EXCLUDED.sound_economia,
         sound_seguridad = EXCLUDED.sound_seguridad,
         updated_at = now()`,
      [
        session.user.id,
        next.inAppEnabled,
        next.emailEnabled,
        next.emailReply,
        next.emailAccepted,
        next.emailModeration,
        next.emailReportResolved,
        next.soundEnabled,
        next.soundSocial,
        next.soundMensajeria,
        next.soundSistema,
        next.soundEconomia,
        next.soundSeguridad,
      ],
    );
    return apiJson(payload(next));
  } catch (error) {
    console.error("Notification preferences update failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible guardar tus preferencias de notificación.", 503);
  }
}
