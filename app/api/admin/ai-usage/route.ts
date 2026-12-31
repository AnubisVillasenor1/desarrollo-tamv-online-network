import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import { pool } from "@/lib/db";
import { calculateAiCostUsd, getAiUsageSnapshot } from "@/lib/usage-billing/ai-usage";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { createHash } from "node:crypto";
import { evaluateActionContract, normalizeActionRequest } from "@/lib/governance/action-contract";
import { persistGovernanceReceipt } from "@/lib/governance/receipt-store";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const headers = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
async function recordAdminReceipt(input: { actorId: string; actionName: string; target: string; payload: unknown }) {
  try {
    const nowIso = new Date().toISOString();
    const payloadDigest = createHash("sha256").update(JSON.stringify(input.payload)).digest("hex");
    const policyDigest = createHash("sha256").update("admin-ai-usage-v1|role-admin").digest("hex");
    const request = normalizeActionRequest({
      action_id: `admin-ai-usage-${input.actionName}-${payloadDigest.slice(0,16)}`,
      actor: { actor_id: input.actorId, actor_type: "human", tenant_id: "tamv", authenticated: true },
      action: { action_kind: `admin.${input.actionName}`, effect_class: "permission_change", scope: "admin", target: input.target, arguments_digest: payloadDigest },
      policy_digest: policyDigest,
      requested_at: nowIso,
      evidence_state: { policy_known: true, identity_verified: true, revocation_checked: true },
      human_approved_claim: false,
    });
    const decision = evaluateActionContract({ request, policyKnown: true, policyAllows: true, identityVerified: true, revocationChecked: true, humanApprovalVerified: true, evaluated_at: nowIso });
    await persistGovernanceReceipt({ decision, effectState: "effect_confirmed", idempotencyKey: `admin-ai-usage:${input.actionName}:${payloadDigest}`, tenantId: "tamv", principalId: input.actorId, agentId: "admin-ai-usage", effectClass: "permission_change", actionName: input.actionName, payload: input.payload });
  } catch (error) {
    console.error("Admin AI usage governance receipt failed", error instanceof Error ? error.message : "unknown error");
  }
}


async function admin(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return { response: Response.json({ error: "authentication_required" }, { status: 401, headers }) };
  if (await getAppRole(session.user.id) !== "admin") {
    return { response: Response.json({ error: "admin_role_required" }, { status: 403, headers }) };
  }
  return { userId: session.user.id };
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "admin-ai-usage-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const authorization = await admin(request);
  if ("response" in authorization) return authorization.response;
  try {
    const snapshot = await getAiUsageSnapshot();
    return Response.json({
      ok: true,
      enforcementEnabled: process.env.TAMV_AI_BILLING_ENFORCEMENT === "true",
      pricingConfigured: calculateAiCostUsd(0, 0) !== null && Number.isFinite(Number(process.env.TAMV_AI_CREDITS_PER_USD)) && Number(process.env.TAMV_AI_CREDITS_PER_USD) > 0 && process.env.TAMV_AI_CREDITS_PER_USD !== undefined && process.env.TAMV_AI_CREDITS_PER_USD !== "",
      snapshot,
    }, { headers });
  } catch {
    return Response.json({ error: "ai_usage_storage_unavailable" }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "admin-ai-usage-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const authorization = await admin(request);
  if ("response" in authorization) return authorization.response;
  if (!isSameOriginRequest(request)) return Response.json({ error: "origin_not_allowed" }, { status: 403, headers });
  let body: unknown;
  try { body = await readJsonBody(request); } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413
        : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return Response.json({ error: "invalid_request_body" }, { status, headers });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "invalid_request" }, { status: 400, headers });
  }
  const value = body as Record<string, unknown>;
  if (value.kind === "credit_pool") {
    const grantedCredits = value.grantedCredits;
    if (typeof grantedCredits !== "number" || !Number.isFinite(grantedCredits) || grantedCredits < 0 || grantedCredits > 1_000_000_000) {
      return Response.json({ error: "invalid_credit_pool" }, { status: 422, headers });
    }
    try {
      await pool.query(
        `INSERT INTO public.ai_credit_pools (id, scope_type, scope_id, granted_credits, updated_by)
         VALUES ('organization:tamv', 'organization', 'tamv', $1, $2)
         ON CONFLICT (scope_type, scope_id) DO UPDATE SET granted_credits = EXCLUDED.granted_credits,
           updated_by = EXCLUDED.updated_by, updated_at = now()`,
        [grantedCredits, authorization.userId],
      );
      await recordAdminReceipt({ actorId: authorization.userId, actionName: "credit_pool.upsert", target: "organization:tamv", payload: { grantedCredits } });
      return Response.json({ ok: true, creditPool: { scopeType: "organization", scopeId: "tamv", grantedCredits } }, { status: 201, headers });
    } catch {
      return Response.json({ error: "ai_usage_storage_unavailable" }, { status: 503, headers });
    }
  }
  const scopeTypeValue = value.scopeType;
  const scopeId = typeof value.scopeId === "string" ? value.scopeId.trim() : "";
  const periodValue = value.period;
  const limitUsd = value.limitUsd;
  const hardLimit = value.hardLimit !== false;
  const active = value.active !== false;
  if (!["organization", "team", "user"].includes(String(scopeTypeValue)) ||
      !["daily", "monthly"].includes(String(periodValue)) ||
      !scopeId || scopeId.length > 160 ||
      typeof limitUsd !== "number" || !Number.isFinite(limitUsd) || limitUsd < 0 || limitUsd > 1_000_000) {
    return Response.json({ error: "invalid_budget_policy" }, { status: 422, headers });
  }
  const scopeType = scopeTypeValue as "organization" | "team" | "user";
  const period = periodValue as "daily" | "monthly";
  if (scopeType === "organization" && scopeId !== "tamv") {
    return Response.json({ error: "organization_scope_must_be_tamv" }, { status: 422, headers });
  }
  try {
    const id = `${scopeType}:${scopeId}:${period}`;
    await pool.query(
      `INSERT INTO public.ai_usage_budgets
       (id, scope_type, scope_id, period, limit_usd, hard_limit, active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (scope_type, scope_id, period) DO UPDATE SET
         limit_usd = EXCLUDED.limit_usd, hard_limit = EXCLUDED.hard_limit,
         active = EXCLUDED.active, updated_at = now()`,
      [id, scopeType, scopeId, period, limitUsd, hardLimit, active, authorization.userId],
    );
    await recordAdminReceipt({ actorId: authorization.userId, actionName: "budget.upsert", target: id, payload: { scopeType, scopeId, period, limitUsd, hardLimit, active } });
    return Response.json({ ok: true, policy: { id, scopeType, scopeId, period, limitUsd, hardLimit, active } }, { status: 201, headers });
  } catch {
    return Response.json({ error: "ai_usage_storage_unavailable" }, { status: 503, headers });
  }
}
