import { z } from "zod";
import { getRequestSession } from "@/lib/auth-helpers";
import { pool } from "@/lib/db";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { validatePushSubscription, validateVapidConfig } from "@/lib/push/vapid-gate";
import { vapidConfigFromEnv, WEB_PUSH_CLIENT_LIMITS } from "@/lib/push/web-push";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const subscribeSchema = z
  .object({
    endpoint: z.string().min(12).max(2048),
    keys: z.object({ p256dh: z.string().min(1).max(256), auth: z.string().min(1).max(128) }).strict(),
  })
  .strict();

/** Registra (o refresca) la suscripción Web Push de la persona autenticada. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);
  const limited = await enforcePublicRateLimit(request, { scope: "push-subscribe", limit: 20, windowMs: 60_000 });
  if (limited) return limited;

  const session = await getRequestSession(request.headers);
  if (!session?.user) return apiError("Inicia sesión para activar las notificaciones push.", 401);

  if (!validateVapidConfig(vapidConfigFromEnv()).ready) {
    return apiError("Las notificaciones push aún no están configuradas en el servidor.", 503);
  }

  let input: unknown;
  try {
    input = await readJsonBody(request, 8_192);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = subscribeSchema.safeParse(input);
  if (!parsed.success) return apiError("Suscripción push no válida.", 422);

  const validated = validatePushSubscription(parsed.data);
  if (!validated.valid) return apiError(validated.errors.join("; "), 422);

  try {
    const existing = await pool.query(
      "SELECT id, user_id FROM public.web_push_subscriptions WHERE endpoint = $1",
      [parsed.data.endpoint],
    );
    const ownedByCaller = existing.rows.some((row) => row.user_id === session.user.id);
    if (!ownedByCaller) {
      const count = await pool.query(
        "SELECT count(*)::int AS total FROM public.web_push_subscriptions WHERE user_id = $1 AND disabled_at IS NULL",
        [session.user.id],
      );
      if (Number(count.rows[0]?.total ?? 0) >= WEB_PUSH_CLIENT_LIMITS.maxSubscriptionsPerUser) {
        return apiError("Alcanzaste el máximo de dispositivos con push activado.", 409);
      }
    }

    const saved = await pool.query(
      `INSERT INTO public.web_push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (endpoint) DO UPDATE
         SET user_id = EXCLUDED.user_id,
             p256dh = EXCLUDED.p256dh,
             auth = EXCLUDED.auth,
             user_agent = EXCLUDED.user_agent,
             updated_at = now(),
             disabled_at = NULL,
             failure_count = 0
       RETURNING id`,
      [
        session.user.id,
        parsed.data.endpoint,
        parsed.data.keys.p256dh,
        parsed.data.keys.auth,
        request.headers.get("user-agent")?.slice(0, 300) ?? null,
      ],
    );
    return apiJson({ ok: true, subscriptionId: saved.rows[0]?.id ?? null }, 201);
  } catch (error) {
    console.error("Push subscription save failed", error instanceof Error ? error.message : "unknown error");
    return apiError("No fue posible guardar la suscripción push.", 503);
  }
}
