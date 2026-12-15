import { z } from "zod";

import { auth } from "@/lib/auth";
import { handleIsabellaRequest } from "@/lib/isabella/api";
import { isGatewayModelId } from "@/lib/isabella/model/config";
import { apiError, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const contextItemSchema = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(8_000),
  url: z.string().url().max(2_048).optional(),
}).strict();

const chatSchema = z.object({
  message: z.string().trim().min(1).max(8_000),
  consent_granted: z.literal(true),
  purpose: z.string().trim().min(1).max(160).regex(/^[a-zA-Z0-9._:-]+$/u).optional(),
  model: z.string().trim().max(200).refine(isGatewayModelId, "Se requiere un ID provider/model válido.").optional(),
  context: z.array(contextItemSchema).max(8).optional(),
}).strict();

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-chat",
    limit: 20,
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

  const internalToken = process.env.TAMV_INTERNAL_API_TOKEN;
  if (typeof internalToken !== "string" || internalToken.length < 32) {
    return apiError("La API interna de Isabella no está configurada.", 503);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request, 32_768);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Solicitud inválida. Se requiere mensaje y consentimiento explícito.", 422);
  }

  const internalRequest = new Request(new URL("/api/v1/isabella/model/chat", request.url), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${internalToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      message: parsed.data.message,
      purpose: parsed.data.purpose ?? "general_assistance",
      model: parsed.data.model,
      context: parsed.data.context,
      data_classes: ["internal"],
      consent_granted: true,
      // Client input cannot self-assert a privileged human approval.
      human_approved: false,
      risk_level: "medium",
    }),
  });

  const upstream = await handleIsabellaRequest(internalRequest, ["model", "chat"], {
    env: process.env,
    governanceContext: {
      principalId: `user:${session.user.id}`,
      tenantId: process.env.TAMV_TENANT_ID?.trim() || "tamv",
      mfaVerified: false,
    },
  });
  const upstreamPayload: unknown = await upstream.json().catch(() => null);
  const noStoreHeaders = {
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  };
  if (!upstream.ok || !upstreamPayload || typeof upstreamPayload !== "object") {
    const rawCode = upstreamPayload && typeof upstreamPayload === "object"
      ? (upstreamPayload as { error?: unknown }).error
      : undefined;
    const allowedCodes = new Set([
      "ISABELLA_API_NOT_CONFIGURED", "UNAUTHORIZED", "MODEL_INVALID_CONFIG", "INVALID_MODEL_REQUEST", "GOVERNANCE_BLOCKED",
      "CONSENT_REQUIRED", "HUMAN_APPROVAL_REQUIRED", "SECRET_MATERIAL",
      "MODEL_TIMEOUT", "MODEL_AUTH_FAILED", "MODEL_RATE_LIMITED",
      "MODEL_UPSTREAM_ERROR", "MODEL_INVALID_RESPONSE", "AI_BUDGET_EXCEEDED",
      "AI_BUDGET_NOT_CONFIGURED", "AI_BILLING_UNAVAILABLE",
      "AI_CREDIT_POOL_NOT_CONFIGURED", "AI_CREDIT_POOL_EXHAUSTED",
      "AI_USAGE_RECONCILIATION_REQUIRED", "LATAMV_GOVERNANCE_NOT_CONFIGURED_OR_INVALID",
      "LATAMV_GOVERNANCE_POLICY_SIGNATURE_INVALID", "LATAMV_GOVERNANCE_POLICY_REVISION_STALE",
      "LATAMV_GOVERNANCE_DENIED",
    ]);
    const code = typeof rawCode === "string" && allowedCodes.has(rawCode)
      ? rawCode
      : "ISABELLA_REQUEST_FAILED";
    return Response.json({ success: false, error: code }, {
      status: upstream.ok ? 502 : upstream.status,
      headers: noStoreHeaders,
    });
  }

  const record = upstreamPayload as {
    success?: unknown;
    traceId?: unknown;
    data?: {
      content?: unknown;
      governance?: { decision?: unknown; requiresHumanReview?: unknown };
      audit?: { request_digest?: unknown; response_digest?: unknown; redactions?: unknown; timestamp?: unknown };
    };
  };
  if (record.success !== true || typeof record.data?.content !== "string") {
    return Response.json({ success: false, error: "ISABELLA_INVALID_UPSTREAM_RESPONSE" }, {
      status: 502,
      headers: noStoreHeaders,
    });
  }
  return Response.json({
    success: true,
    ...(typeof record.traceId === "string" ? { traceId: record.traceId } : {}),
    data: {
      content: record.data.content,
      governance: {
        decision: typeof record.data.governance?.decision === "string" ? record.data.governance.decision : "unknown",
        requiresHumanReview: record.data.governance?.requiresHumanReview === true,
      },
      audit: {
        request_digest: typeof record.data.audit?.request_digest === "string" ? record.data.audit.request_digest : null,
        response_digest: typeof record.data.audit?.response_digest === "string" ? record.data.audit.response_digest : null,
        redactions: Array.isArray(record.data.audit?.redactions) ? record.data.audit.redactions : [],
        timestamp: typeof record.data.audit?.timestamp === "string" ? record.data.audit.timestamp : null,
      },
    },
  }, { status: 200, headers: noStoreHeaders });
}
