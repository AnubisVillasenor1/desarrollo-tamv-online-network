import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db, pool } from "@/lib/db";
import { accountPolicyConsents } from "@/lib/db/schema";
import { classifyTamvIntent } from "@/lib/tamv-intent-classifier";
import { POST as adjudicateMuoTamv } from "@/app/api/v1/governance/muo-tamv/route";
import { enqueueFederationJob } from "@/lib/federation/heptafederation-runtime";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { apiError, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const contextItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(4_000),
  url: z.string().url().max(2_048).optional(),
}).strict();

const chatSchema = z.object({
  message: z.string().trim().min(1).max(8_000),
  consent_granted: z.literal(true),
  purpose: z.string().trim().min(1).max(160).regex(/^[a-zA-Z0-9._:-]+$/u).optional(),
  context: z.array(contextItemSchema).max(8).optional(),
}).strict();

const LICENSES = ["CC-BY-4.0", "Apache-2.0", "AGPL-3.0", "TAMV-PRIVATE", "HYBRID"] as const;
type License = (typeof LICENSES)[number];

function noStore(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function errorCode(payload: unknown): string {
  if (payload && typeof payload === "object" && "error" in payload &&
      typeof (payload as { error?: unknown }).error === "string") {
    return (payload as { error: string }).error.slice(0, 128);
  }
  return "GOVERNANCE_BLOCKED";
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-federated-chat",
    limit: 12,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return apiError("No fue posible comprobar la sesión.", 503);
  }
  if (!session?.user) return apiError("Inicia sesión para usar Isabella.", 401);

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request, 32_768);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = chatSchema.safeParse(rawBody);
  if (!parsed.success) return apiError("Solicitud inválida. Se requiere mensaje y consentimiento explícito.", 422);

  // Gateway credentials and model identifiers live on the F5 node, never on the
  // web control plane. Capability advertisement is accepted only after a signed
  // heartbeat from an administrator-authorized node.
  let f5ExecutorAvailable = false;
  try {
    const executor = await pool.query(
      `SELECT 1
         FROM public.tamv_federation_nodes
        WHERE profile_id = $1 AND federation_code = 'F5' AND status = 'active'
          AND last_seen_at >= clock_timestamp() - interval '90 seconds'
          AND allowed_tasks @> ARRAY['isabella.inference']::text[]
          AND capabilities->'tasks' ? 'isabella.inference'
        LIMIT 1`,
      ["tamv-hepta-operational-v2"],
    );
    f5ExecutorAvailable = executor.rows.length > 0;
  } catch {
    return apiError("No fue posible verificar la disponibilidad del nodo cognitivo F5.", 503);
  }
  if (!f5ExecutorAvailable) {
    return apiError("No hay un nodo F5 vivo y autorizado para ejecutar inferencia de Isabella.", 503);
  }

  // Reuse the existing identity/consent gate. Isabella's cognitive execution is F5;
  // the M.U.O. identity check remains in the existing F1 consent path.
  const policyVersion = process.env.MUO_POLICY_VERSION?.trim() ?? "";
  const acceptedLicenses = [...new Set(
    (process.env.MUO_ACCEPTED_LICENSES ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value): value is License => (LICENSES as readonly string[]).includes(value)),
  )];
  const memberScopes = new Set(
    (process.env.MUO_MEMBER_SCOPES ?? "").split(",").map((value) => value.trim()).filter(Boolean),
  );
  if (!policyVersion || acceptedLicenses.length === 0 || !memberScopes.has("draft")) {
    return apiError("La compuerta M.U.O.-TAMV no está configurada.", 503);
  }

  let consentRows: Array<{ id: string; policyKey: string }>;
  try {
    consentRows = await db
      .select({ id: accountPolicyConsents.id, policyKey: accountPolicyConsents.policyKey })
      .from(accountPolicyConsents)
      .where(and(
        eq(accountPolicyConsents.userId, session.user.id),
        eq(accountPolicyConsents.policyVersion, policyVersion),
        inArray(accountPolicyConsents.policyKey, acceptedLicenses.map((license) => "tamv-governance:" + license)),
      ))
      .limit(1);
  } catch {
    return apiError("No fue posible comprobar la aceptación de gobernanza.", 503);
  }
  const consent = consentRows[0];
  if (!consent) {
    return noStore({
      success: false,
      error: "MUO_POLICY_CONSENT_REQUIRED",
      policyVersion,
      acceptedLicenses,
      consentEndpoint: "/api/v1/governance/muo-tamv/consent",
    }, 403);
  }

  const license = consent.policyKey.slice("tamv-governance:".length) as License;
  const intentDomain = classifyTamvIntent(parsed.data.message);
  const intentByDomain = {
    governance: "technical_analysis",
    isabella: "technical_analysis",
    territory: "territorial_service",
    research: "scientific_documentation",
    developers: "technical_analysis",
    community: "commercial_flow",
    guide: "creative_work",
  } as const;

  const gateHeaders = new Headers(request.headers);
  gateHeaders.set("Content-Type", "application/json");
  gateHeaders.set("Origin", new URL(request.url).origin);
  gateHeaders.delete("Content-Length");
  gateHeaders.delete("Content-Encoding");
  gateHeaders.delete("Transfer-Encoding");
  gateHeaders.set("Idempotency-Key", "isabella-f5:" + session.user.id + ":" + randomUUID());

  const gateRequest = new Request(new URL("/api/v1/governance/muo-tamv", request.url), {
    method: "POST",
    headers: gateHeaders,
    body: JSON.stringify({
      federation: "F1",
      level: "L2",
      sublevel: "P3",
      mode: "online",
      intent: intentByDomain[intentDomain],
      license,
      requestedAction: "draft",
      evidenceRefs: ["account-policy-consent:" + consent.id],
    }),
  });

  let gateResponse: Response;
  try {
    gateResponse = await adjudicateMuoTamv(gateRequest);
  } catch {
    return apiError("La compuerta M.U.O.-TAMV no está disponible.", 503);
  }
  const gatePayload: unknown = await gateResponse.json().catch(() => null);
  if (!gateResponse.ok || !gatePayload || typeof gatePayload !== "object" ||
      (gatePayload as { success?: unknown }).success !== true) {
    return noStore({
      success: false,
      error: errorCode(gatePayload),
      decision: gatePayload && typeof gatePayload === "object"
        ? (gatePayload as { decision?: unknown }).decision ?? null
        : null,
    }, gateResponse.status);
  }

  const audit = (gatePayload as {
    audit?: { eventId?: unknown; hash?: unknown; sequence?: unknown };
  }).audit ?? {};
  const requestId = randomUUID();

  try {
    const queued = await enqueueFederationJob({
      federationCode: "F5",
      taskType: "isabella.inference",
      requestedBy: session.user.id,
      payload: {
        requestId,
        message: parsed.data.message,
        purpose: parsed.data.purpose ?? "general_assistance",
        context: parsed.data.context ?? [],
        governance: {
          protocol: "M.U.O.-TAMV",
          decision: "ALLOW",
          policyVersion,
          license,
          intent: intentByDomain[intentDomain],
          audit: {
            eventId: typeof audit.eventId === "string" ? audit.eventId : null,
            hash: typeof audit.hash === "string" ? audit.hash : null,
            sequence: typeof audit.sequence === "number" ? audit.sequence : null,
          },
        },
      },
    });
    // Same { success, data } envelope as every other federation endpoint;
    // the Isabella console polls data.pollUrl on the 202 response.
    return noStore({
      success: true,
      data: {
        status: "queued",
        requestId,
        federation: "F5",
        jobId: queued.jobId,
        pollUrl: "/api/v1/federation/jobs/" + queued.jobId,
        payloadSha256: queued.payloadSha256,
        governance: {
          decision: "ALLOW",
          policyVersion,
          license,
          intent: intentByDomain[intentDomain],
          audit,
        },
        execution: "ASYNC_NODE_FEDERATION",
      },
    }, 202);
  } catch {
    return apiError("No fue posible encolar la inferencia en F5. No se ejecutó el modelo.", 503);
  }
}
