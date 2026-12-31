import { intentByDomain, readIsabellaGate } from "@/lib/governance/isabella-gate";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { accountPolicyConsents } from "@/lib/db/schema";
import { classifyTamvIntent } from "@/lib/tamv-intent-classifier";
import { POST as adjudicateMuoTamv } from "@/app/api/v1/governance/muo-tamv/route";
import { POST as enqueueFederatedIsabellaChat } from "@/app/api/v1/federation/isabella/chat/route";
import { answerQuestion } from "@/lib/isabella/answer";
import { handleIsabellaRequest, loadCorpus } from "@/lib/isabella/api";
import { addUserMemories, memoriesToContextItem, searchUserMemories } from "@/lib/isabella/memory/mem0";
import { archiveMemoryTurn, findRecentTurns, recentTurnsToMemories } from "@/lib/isabella/memory/mongo-store";
import { recordMemoryEvent } from "@/lib/isabella/memory/prisma-store";
import { isGatewayModelId } from "@/lib/isabella/model/config";
import { apiError, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { elapsedMs, requestBodyErrorStatus, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { externalInferenceConfigured } from "@/lib/api/capabilities";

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
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const response = await postChat(request, requestId, started);
  return withContractHeaders(response, requestId, elapsedMs(started));
}

async function postChat(request: Request, requestId: string, started: number) {
  // Gradual cutover: the authenticated console keeps the legacy path until all
  // seven domains, keys, Gateway credentials and node heartbeats are verified.
  if (process.env.TAMV_ISABELLA_FEDERATED_EXECUTION === "true") {
    return enqueueFederatedIsabellaChat(request);
  }
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403, { requestId, durationMs: elapsedMs(started) });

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
    return apiError("No fue posible comprobar la sesión.", 503, { requestId, durationMs: elapsedMs(started) });
  }
  if (!session?.user) return apiError("Inicia sesión para usar Isabella.", 401, { requestId, durationMs: elapsedMs(started) });

  const internalToken = process.env.TAMV_INTERNAL_API_TOKEN;
  if (typeof internalToken !== "string" || internalToken.length < 32) {
    return apiError("La API interna de Isabella no está configurada.", 503, { requestId, durationMs: elapsedMs(started) });
  }

  if (!externalInferenceConfigured(process.env)) {
    // Fallback local explícito: mantiene Isabella utilizable sin gateway externo.
    const localCorpus = loadCorpus();
    if (localCorpus) {
      try {
        const raw = await readJsonBody(request.clone(), 32_768);
        const parsedLocal = chatSchema.safeParse(raw);
        if (parsedLocal.success) {
          const local = answerQuestion(localCorpus, parsedLocal.data.message);
          return Response.json(
            {
              success: true,
              requestId,
              mode: "local-fallback",
              evidenceLevel: "local-corpus",
              message: local.answer,
              sources: local.sources,
              notice: "Inferencia externa no configurada; respuesta local basada en corpus (no generativa).",
            },
            { status: 200, headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" } },
          );
        }
      } catch {
        // cae a 503 explícito
      }
    }
    return Response.json(
      { success: false, error: "MODEL_NOT_CONFIGURED", code: "MODEL_NOT_CONFIGURED",
        message: "La inferencia externa de Isabella no está configurada; no se simula una respuesta.", requestId },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" } },
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request, 32_768);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", error instanceof RequestBodyError ? requestBodyErrorStatus(error.code) : 400, { requestId, durationMs: elapsedMs(started) });
  }
  const parsed = chatSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Solicitud inválida. Se requiere mensaje y consentimiento explícito.", 422, { requestId, durationMs: elapsedMs(started) });
  }

  // The user-facing Isabella path cannot bypass the same M.U.O. gate used by governance APIs.
  const policyVersion = process.env.MUO_POLICY_VERSION?.trim() ?? "";
  const allowedMuoLicenses = new Set(["CC-BY-4.0", "Apache-2.0", "AGPL-3.0", "TAMV-PRIVATE", "HYBRID"]);
  const acceptedLicenses = [...new Set(
    (process.env.MUO_ACCEPTED_LICENSES ?? "").split(",").map((value) => value.trim()).filter((value) => allowedMuoLicenses.has(value)),
  )];
  const memberScopes = new Set(
    (process.env.MUO_MEMBER_SCOPES ?? "").split(",").map((value) => value.trim()).filter(Boolean),
  );
  if (!policyVersion || acceptedLicenses.length === 0 || !memberScopes.has("draft")) {
    return apiError("La compuerta M.U.O.-TAMV no está configurada.", 503, { requestId, durationMs: elapsedMs(started) });
  }

  let policyConsents: Array<{ id: string; policyKey: string }>;
  try {
    policyConsents = await db
      .select({ id: accountPolicyConsents.id, policyKey: accountPolicyConsents.policyKey })
      .from(accountPolicyConsents)
      .where(and(
        eq(accountPolicyConsents.userId, session.user.id),
        eq(accountPolicyConsents.policyVersion, policyVersion),
        inArray(accountPolicyConsents.policyKey, acceptedLicenses.map((license) => `tamv-governance:${license}`)),
      ))
      .limit(1);
  } catch {
    return apiError("No fue posible comprobar la aceptación de gobernanza.", 503, { requestId, durationMs: elapsedMs(started) });
  }
  const consent = policyConsents[0];
  if (!consent) {
    return Response.json({
      success: false,
      requestId,
      error: "MUO_POLICY_CONSENT_REQUIRED",
      policyVersion,
      acceptedLicenses,
      consentEndpoint: "/api/v1/governance/muo-tamv/consent",
    }, { status: 403, headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  const license = consent.policyKey.slice("tamv-governance:".length) as
    "CC-BY-4.0" | "Apache-2.0" | "AGPL-3.0" | "TAMV-PRIVATE" | "HYBRID";
  const intentDomain = classifyTamvIntent(parsed.data.message);
  const gateHeaders = new Headers(request.headers);
  gateHeaders.set("Content-Type", "application/json");
  gateHeaders.set("Origin", new URL(request.url).origin);
  gateHeaders.delete("Content-Length");
  gateHeaders.delete("Content-Encoding");
  gateHeaders.delete("Transfer-Encoding");
  gateHeaders.set("Idempotency-Key", `isabella-chat:${session.user.id}:${randomUUID()}`);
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
      evidenceRefs: [`account-policy-consent:${consent.id}`],
    }),
  });
  let gateResponse: Response;
  try {
    gateResponse = await adjudicateMuoTamv(gateRequest);
  } catch {
    return apiError("La compuerta M.U.O.-TAMV no está disponible.", 503, { requestId, durationMs: elapsedMs(started) });
  }
  const audit = await readIsabellaGate(gateResponse, intentByDomain[intentDomain]);
  if (audit instanceof Response) return audit;

  // Memoria gobernada: Mem0 primero; si no hay recuerdos, turnos recientes de MongoDB Atlas.
  // Ambos modulos degradan de forma fail-open y redactan secretos/correos antes de salir.
  const memoryStarted = performance.now();
  const mem0Search = await searchUserMemories(session.user.id, parsed.data.message);
  let memoryTexts = mem0Search.memories;
  let memorySource: "mem0" | "mongodb" | "none" = memoryTexts.length > 0 ? "mem0" : "none";
  if (memoryTexts.length === 0) {
    const mongoRecent = await findRecentTurns(session.user.id, 3);
    const recentMemories = recentTurnsToMemories(mongoRecent.turns);
    if (recentMemories.length > 0) {
      memoryTexts = recentMemories;
      memorySource = "mongodb";
    }
  }
  const memoryContext = memoriesToContextItem(memoryTexts);
  const requestContext = [
    ...(memoryContext ? [memoryContext] : []),
    ...(parsed.data.context ?? []),
  ].slice(0, 8);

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
      ...(requestContext.length > 0 ? { context: requestContext } : {}),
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
      "ISABELLA_API_NOT_CONFIGURED", "MODEL_NOT_CONFIGURED", "UNAUTHORIZED", "MODEL_INVALID_CONFIG", "INVALID_MODEL_REQUEST", "GOVERNANCE_BLOCKED",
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
    return Response.json({ success: false, error: code, code, requestId }, {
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
      research?: { status?: unknown; corpusSha256?: unknown; chunksSearched?: unknown; citations?: unknown; note?: unknown };
      audit?: { request_digest?: unknown; response_digest?: unknown; redactions?: unknown; timestamp?: unknown };
    };
  };
  if (record.success !== true || typeof record.data?.content !== "string") {
    return Response.json({ success: false, error: "ISABELLA_INVALID_UPSTREAM_RESPONSE", code: "ISABELLA_INVALID_UPSTREAM_RESPONSE", requestId }, {
      status: 502,
      headers: noStoreHeaders,
    });
  }
  const replyText = record.data.content;
  const modelUsed = parsed.data.model ?? null;
  const memoryWriteStarted = performance.now();
  const [mem0Outcome, mongoOutcome] = await Promise.allSettled([
    addUserMemories(session.user.id, parsed.data.message, replyText, {
      metadata: { requestId, model: modelUsed },
    }),
    archiveMemoryTurn({
      userId: session.user.id,
      requestId,
      source: "isabella-chat",
      userMessage: parsed.data.message,
      assistantReply: replyText,
      model: modelUsed,
      memoriesUsed: memoryTexts.length,
    }),
  ]);
  const mem0WriteStatus = mem0Outcome.status === "fulfilled" ? mem0Outcome.value.status : "unavailable";
  const mongoWriteStatus = mongoOutcome.status === "fulfilled" ? mongoOutcome.value.status : "unavailable";
  const memoryWriteLatencyMs = Math.round(performance.now() - memoryWriteStarted);
  // Auditoria Prisma/Postgres: solo digests y metadatos, nunca contenido; degrada sin romper el turno.
  const prismaBase = {
    userId: session.user.id,
    requestId,
    source: "isabella-chat" as const,
    userMessage: parsed.data.message,
    assistantReply: replyText,
    model: modelUsed,
    memoriesUsed: memoryTexts.length,
    latencyMs: memoryWriteLatencyMs,
  };
  const [prismaMem0, prismaMongo] = await Promise.allSettled([
    recordMemoryEvent({ ...prismaBase, provider: "mem0", status: mem0WriteStatus }),
    recordMemoryEvent({ ...prismaBase, provider: "mongodb", status: mongoWriteStatus }),
  ]);
  const auditStatuses = [prismaMem0, prismaMongo].map((outcome) =>
    outcome.status === "fulfilled" ? outcome.value.status : "unavailable");
  const auditStatus = auditStatuses.every((status) => status === "ok")
    ? "ok"
    : auditStatuses.some((status) => status === "ok") ? "partial" : auditStatuses[0];

  return Response.json({
    success: true,
    requestId,
    ...(typeof record.traceId === "string" ? { traceId: record.traceId } : {}),
    memory: {
      retrieval: {
        source: memorySource,
        status: mem0Search.status,
        count: memoryTexts.length,
        latencyMs: Math.round(performance.now() - memoryStarted),
      },
      persistence: { mem0: mem0WriteStatus, mongodb: mongoWriteStatus, audit: auditStatus },
    },
    data: {
      content: record.data.content,
      governance: {
        decision: typeof record.data.governance?.decision === "string" ? record.data.governance.decision : "unknown",
        requiresHumanReview: record.data.governance?.requiresHumanReview === true,
        muo: {
          decision: "ALLOW",
          policyVersion,
          license,
          intent: intentByDomain[intentDomain],
          audit,
        },
      },
      research: {
        status: typeof record.data.research?.status === "string" ? record.data.research.status : "unavailable",
        corpusSha256: typeof record.data.research?.corpusSha256 === "string" ? record.data.research.corpusSha256 : null,
        chunksSearched: typeof record.data.research?.chunksSearched === "number" ? record.data.research.chunksSearched : 0,
        citations: Array.isArray(record.data.research?.citations) ? record.data.research.citations : [],
        note: typeof record.data.research?.note === "string" ? record.data.research.note : "No se recibió evidencia del corpus de investigación.",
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
