import { apiJson } from "@/lib/http";
import { pushGateStatus } from "@/lib/push/vapid-gate";
import { vapidConfigFromEnv } from "@/lib/push/web-push";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Estado push fail-closed: sin VAPID documentado y configurado por Edwin
 * no se aceptan suscripciones ni se envía nada. No lee secretos.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "push-status-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return apiJson({ ok: true, ...pushGateStatus(vapidConfigFromEnv()) });
}
