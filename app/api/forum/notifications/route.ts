import { pool } from "@/lib/db";
import { getRequestSession } from "@/lib/auth-helpers";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { buildNotificationDigest, classifyAdaptiveNotification } from "@/lib/notifications/adaptive-policy";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Private inbox: every query is scoped to the authenticated recipient. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "forum-notifications-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para consultar tus notificaciones.", 401);
  try {
    const result = await pool.query(
      `SELECT n.id, n.notification_type AS "type", n.title, n.body,
              n.topic_id AS "topicId", n.reply_id AS "replyId",
              n.created_at AS "createdAt", n.read_at AS "readAt",
              (SELECT count(*)::int FROM public.forum_notifications unread
                WHERE unread.recipient_user_id = n.recipient_user_id AND unread.read_at IS NULL) AS "unreadCount"
         FROM public.forum_notifications n
        WHERE n.recipient_user_id = $1
        ORDER BY n.created_at DESC, n.id DESC
        LIMIT 50`,
      [session.user.id],
    );
    const notifications = result.rows.map((row) => ({
      ...row,
      unreadCount: Number(row.unreadCount ?? 0),
      adaptive: classifyAdaptiveNotification(row),
    }));
    return apiJson({
      notifications,
      unreadCount: Number(result.rows[0]?.unreadCount ?? 0),
      digest: buildNotificationDigest(result.rows),
      policy: { name: "tamv-adaptive-notifications", version: "1.0.0", inference: "classical-deterministic" },
    });
  } catch (error) {
    console.error("Forum notifications read failed", error instanceof Error ? error.message : "unknown error");
    return apiError("Las notificaciones no están disponibles temporalmente.", 503);
  }
}

export async function PATCH(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "forum-notifications-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para actualizar tus notificaciones.", 401);
  let input: unknown;
  try {
    input = await readJsonBody(request, 16_384);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return apiError("Solicitud no válida.", 400);
  const data = input as Record<string, unknown>;
  try {
    if (data.markAll === true) {
      const result = await pool.query(
        "UPDATE public.forum_notifications SET read_at = now() WHERE recipient_user_id = $1 AND read_at IS NULL",
        [session.user.id],
      );
      return apiJson({ markedRead: result.rowCount ?? 0 });
    }
    if (!Array.isArray(data.ids) || data.ids.length < 1 || data.ids.length > 50 ||
        !data.ids.every((value) => typeof value === "string" && ID_PATTERN.test(value))) {
      return apiError("Indica hasta 50 identificadores de notificación válidos o markAll=true.", 400);
    }
    const result = await pool.query(
      "UPDATE public.forum_notifications SET read_at = now() WHERE recipient_user_id = $1 AND id = ANY($2::text[]) AND read_at IS NULL",
      [session.user.id, data.ids],
    );
    return apiJson({ markedRead: result.rowCount ?? 0 });
  } catch (error) {
    console.error("Forum notifications update failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible actualizar las notificaciones.", 503);
  }
}
