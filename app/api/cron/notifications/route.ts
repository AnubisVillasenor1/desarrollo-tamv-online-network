import { pool } from "@/lib/db";
import { verifyBearer } from "@/lib/evolution-engine/auth";
import { dispatchPendingNotificationEmails } from "@/lib/notifications/dispatch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Invocado por Vercel Cron (Authorization: Bearer <CRON_SECRET>).
 * Drena el outbox de correo de notificaciones. Sin Resend configurado
 * responde 503 con el conteo en cola: estado declarado, nunca éxito fingido.
 */
export async function GET(request: Request) {
  if (!verifyBearer(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  try {
    const result = await dispatchPendingNotificationEmails(pool, { limit: 50 });
    if (!result.configured) {
      return Response.json(
        {
          error: "El envío de correo de notificaciones no está configurado (RESEND_API_KEY / remitente). Los avisos quedan en cola.",
          queued: result.queued,
        },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("Notification email dispatch failed", error instanceof Error ? error.message : "unknown error");
    return Response.json(
      { error: "No fue posible despachar el correo de notificaciones." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
