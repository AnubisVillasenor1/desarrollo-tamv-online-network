import { NextResponse } from "next/server";
import { z } from "zod";
import {
  FEDERATION_EVENT_SCHEMA,
  FEDERATION_EVENT_SCHEMA_VERSION,
  FEDERATION_EVENT_TYPES,
  replayFederationEvents,
} from "@/lib/federation/events";
import {
  CANONICAL_FEDERATION_PROFILE_ID,
  CANONICAL_FEDERATION_PROFILE_VERSION,
} from "@/lib/federation/canonical-registry";
import {
  FEDERATION_NO_STORE,
  federationProblem,
  readFederationJson,
  requireFederationAdmin,
  requireFederationSession,
} from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  events: z.array(z.record(z.string(), z.unknown())).min(1).max(20),
}).strict();

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-federation-events-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const actor = await requireFederationSession(request);
  if (actor instanceof Response) return actor;
  return NextResponse.json({
    success: true,
    data: {
      schema: FEDERATION_EVENT_SCHEMA,
      schemaVersion: FEDERATION_EVENT_SCHEMA_VERSION,
      profileId: CANONICAL_FEDERATION_PROFILE_ID,
      profileVersion: CANONICAL_FEDERATION_PROFILE_VERSION,
      types: FEDERATION_EVENT_TYPES,
      mappingPolicy: "UNMAPPED_BY_DEFAULT",
      replayPolicy: "idempotencyKey + monotonically increasing sequence per issuer",
      note: "Validación y replay determinista en memoria; no acredita persistencia, entrega ni consenso entre federaciones.",
    },
  }, { headers: FEDERATION_NO_STORE });
}

export async function POST(request: Request): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  const limited = await enforcePublicRateLimit(request, { scope: "federation-events-replay", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readFederationJson(request, 64 * 1024);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body);
  if (!parsed.success) return federationProblem(422, "FEDERATION_EVENTS_SCHEMA_INVALID", "Se requiere un lote de 1 a 20 eventos.");
  const report = replayFederationEvents(parsed.data.events);
  return NextResponse.json({ success: report.rejected.length === 0, data: report }, { headers: FEDERATION_NO_STORE });
}
