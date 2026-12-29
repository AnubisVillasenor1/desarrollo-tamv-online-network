import { z } from "zod";
import { getRequestSession } from "@/lib/auth-helpers";
import { pool } from "@/lib/db";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const unsubscribeSchema = z.object({ endpoint: z.string().min(12).max(2048) }).strict();

/** Elimina la suscripción push del endpoint indicado, solo si es de la persona autenticada. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const limited = await enforcePublicRateLimit(request, { scope: "push-unsubscribe", limit: 30, windowMs: 60_000 });
  if (limited) return limited;

  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para desactivar las notificaciones push.", 401);

  let input: unknown;
  try {
    input = await readJsonBody(request, 4_096);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = unsubscribeSchema.safeParse(input);
  if (!parsed.success) return apiError("Solicitud de baja push no válida.", 422);

  try {
    const removed = await pool.query(
      "DELETE FROM public.web_push_subscriptions WHERE endpoint = $1 AND user_id = $2",
      [parsed.data.endpoint, session.user.id],
    );
    return apiJson({ ok: true, removed: Number(removed.rowCount ?? 0) });
  } catch (error) {
    console.error("Push unsubscribe failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible eliminar la suscripción push.", 503);
  }
}
