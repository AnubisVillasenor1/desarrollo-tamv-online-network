import { pool } from "@/lib/db";
import { verifyBearer } from "@/lib/evolution-engine/auth";
import { dispatchPendingNotificationEmails, type DispatchResult } from "@/lib/notifications/dispatch";
import { dispatchPendingNotificationPush, type PushDispatchResult } from "@/lib/push/dispatch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Invocado por Vercel Cron (Authorization: Bearer <CRON_SECRET>).
 * Drena el outbox de correo y la cola de Web Push de notificaciones.
 * Un canal sin configuración no se reclama: si ninguno está configurado
 * responde 503 con el conteo en cola (estado declarado, nunca éxito fingido).
 * Un fallo en un canal no impide intentar el otro.
 */
export async function GET(request: Request) {
  if (!verifyBearer(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }

  let emailResult: DispatchResult | null = null;
  let pushResult: PushDispatchResult | null = null;
  let emailFailed = false;
  let pushFailed = false;

  try {
    emailResult = await dispatchPendingNotificationEmails(pool, { limit: 50 });
  } catch (error) {
    emailFailed = true;
    console.error("Notification email dispatch failed", error instanceof Error ? error.message : "unknown error");
  }
  try {
    pushResult = await dispatchPendingNotificationPush(pool, { limit: 50 });
  } catch (error) {
    pushFailed = true;
    console.error("Notification push dispatch failed", error instanceof Error ? error.message : "unknown error");
  }

  if ((emailFailed && pushFailed) || (!emailResult && !pushResult)) {
    return Response.json(
      { error: "No fue posible despachar las notificaciones." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const emailConfigured = emailResult?.configured === true;
  const pushConfigured = pushResult?.configured === true;
  if (!emailConfigured && !pushConfigured) {
    return Response.json(
      {
        error: "Ni el correo (RESEND_API_KEY / remitente) ni el Web Push (VAPID) de notificaciones están configurados. Los avisos quedan en cola.",
        queued: emailResult?.queued ?? 0,
        pushQueued: pushResult?.queued ?? 0,
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  return Response.json(
    { configured: true, email: emailResult, push: pushResult },
    { headers: { "cache-control": "no-store" } },
  );
}
