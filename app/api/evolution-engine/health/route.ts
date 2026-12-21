import { pool } from "@/lib/db";
import { isStrongSecret } from "@/lib/evolution-engine/auth";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Estado del motor sin revelar secretos ni detalles de infraestructura: solo
 * indica si cada pieza está presente y operativa. El error del driver nunca se
 * devuelve en la respuesta; queda como estado acotado "error".
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "evolution-engine-health-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const checks: Record<string, string> = {};
  try {
    await pool.query("select 1 from evo_flags limit 1");
    checks.database = "ok";
  } catch {
    checks.database = "error";
  }
  checks.github_read_token = process.env.GITHUB_TOKEN_READ ? "ok" : "missing";
  checks.webhook_secret = isStrongSecret(process.env.GITHUB_WEBHOOK_SECRET) ? "ok" : "missing_or_weak";
  checks.admin_key = isStrongSecret(process.env.EVOLUTION_ADMIN_KEY) ? "ok" : "missing_or_weak";
  checks.cron_secret = isStrongSecret(process.env.CRON_SECRET) ? "ok" : "missing_or_weak";
  const ok = Object.values(checks).every((v) => v === "ok");
  return Response.json({ ok, checks }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
