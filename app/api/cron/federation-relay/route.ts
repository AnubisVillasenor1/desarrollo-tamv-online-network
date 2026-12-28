import { pgQuery } from "@/lib/evolution-engine/pg";
import { verifyBearer } from "@/lib/evolution-engine/auth";
import { kafkaBridgeStatus, publishFederationEvents } from "@/lib/federation/kafka-bus";
import type { FederationEventRow } from "@/lib/federation/event-ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const PROFILE_ID = "tamv-hepta-operational-v2";

/**
 * Relay de eventos federativos hacia Kafka (invocado por Vercel Cron o por el
 * CronJob de Kubernetes). Falla cerrado sin CRON_SECRET o sin KAFKA_REST_URL.
 * La fuente es el ledger append-only; la publicación es al-menos-una-vez y
 * cada sobre lleva digest para deduplicación.
 */
export async function GET(request: Request) {
  if (!verifyBearer(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const status = kafkaBridgeStatus(process.env);
  if (!status.configured) {
    return Response.json(
      { ok: false, code: "KAFKA_NOT_CONFIGURED", missing: status.missing },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
  try {
    const sinceMinutes = Math.max(1, Math.min(1440, Number(process.env.TAMV_FEDERATION_RELAY_SINCE_MINUTES ?? 15) || 15));
    const rows = await pgQuery<FederationEventRow & { federation_code: string }>(
      `SELECT federation_code, sequence::text AS sequence, event_id::text AS event_id, event_type,
              actor_type, actor_id, payload, payload_sha256, previous_digest, event_digest
         FROM public.tamv_federation_events
        WHERE profile_id = $1 AND created_at >= now() - make_interval(mins => $2)
        ORDER BY federation_code, sequence ASC
        LIMIT 500`,
      [PROFILE_ID, sinceMinutes],
    );
    const byFederation = new Map<string, FederationEventRow[]>();
    for (const row of rows.rows) {
      const list = byFederation.get(row.federation_code) ?? [];
      list.push(row);
      byFederation.set(row.federation_code, list);
    }
    const results = [];
    for (const [federationCode, events] of byFederation) {
      results.push({
        federationCode,
        ...(await publishFederationEvents({ env: process.env, profileId: PROFILE_ID, federationCode, events })),
      });
    }
    const failed = results.reduce((sum, item) => sum + item.failed.length, 0);
    return Response.json(
      { ok: failed === 0, windowMinutes: sinceMinutes, events: rows.rows.length, federations: results.length, results },
      { status: failed === 0 ? 200 : 207, headers: { "cache-control": "no-store" } },
    );
  } catch {
    return Response.json({ ok: false, code: "FEDERATION_RELAY_UNAVAILABLE" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
