import { createHash } from "node:crypto";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import {
  ECONOMY_SCHEMA,
  EconomyError,
  REVENUE_CATALOG,
  type RevenueModel,
} from "@/lib/economy/catalog.ts";
import {
  EconomyLedgerError,
  getEconomySnapshot,
  listRevenueEntries,
  recordFixedCost,
  recordRevenueEvent,
} from "@/lib/economy/ledger.ts";
import { evaluateActionContract, normalizeActionRequest } from "@/lib/governance/action-contract";
import { persistGovernanceReceipt } from "@/lib/governance/receipt-store";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { safeLog } from "@/lib/observability/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const headers = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

const MONTH_PATTERN = /^\d{4}-(?:0[1-9]|1[0-2])$/u;
const CURRENCY_PATTERN = /^[A-Za-z]{3}$/u;
const MINOR_PATTERN = /^\d{1,24}$/u;

const minorAmount = z.union([
  z.string().regex(MINOR_PATTERN),
  z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
]).transform((value) => BigInt(value));

const optionalMinorAmount = z.union([
  z.string().regex(MINOR_PATTERN),
  z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
]).transform((value) => BigInt(value)).optional();

const metadataSchema = z.record(
  z.string().max(40),
  z.union([z.string().max(120), z.number().finite(), z.boolean()]),
).refine((value) => Object.keys(value).length <= 12, { message: "too_many_metadata_keys" });

const recordSchema = z.object({
  action: z.literal("record"),
  source: z.enum(["manual", "bookpi", "crown", "api"]),
  externalId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/u),
  lineId: z.string().min(2).max(64),
  units: z.number().int().min(1).max(1_000_000_000),
  priceMinor: minorAmount,
  unitCostMinor: optionalMinorAmount,
  paymentFeeMinor: optionalMinorAmount,
  currency: z.string().regex(CURRENCY_PATTERN).optional(),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  metadata: metadataSchema.optional(),
}).strict();

const fixedCostSchema = z.object({
  action: z.literal("fixed_cost"),
  periodMonth: z.string().regex(MONTH_PATTERN),
  lineId: z.string().min(2).max(64).nullable().optional(),
  description: z.string().trim().min(1).max(200),
  amountMinor: minorAmount,
  currency: z.string().regex(CURRENCY_PATTERN).optional(),
}).strict();

const postSchema = z.discriminatedUnion("action", [recordSchema, fixedCostSchema]);

type AdminAuthorization = { userId: string } | { response: Response };

async function authorizeAdmin(request: Request): Promise<AdminAuthorization> {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return { response: Response.json({ error: "authentication_required" }, { status: 401, headers }) };
    }
    const role = await getAppRole(session.user.id);
    if (role !== "admin") {
      return { response: Response.json({ error: "admin_role_required" }, { status: 403, headers }) };
    }
    return { userId: session.user.id };
  } catch {
    return { response: Response.json({ error: "auth_unavailable" }, { status: 503, headers }) };
  }
}

async function recordAdminReceipt(input: {
  actorId: string;
  actionName: string;
  target: string;
  effectClass: "payment" | "internal_write";
  payload: Record<string, unknown>;
}) {
  try {
    const nowIso = new Date().toISOString();
    const payloadDigest = createHash("sha256").update(JSON.stringify(input.payload)).digest("hex");
    const policyDigest = createHash("sha256").update("sovereign-economy-v1|role-admin").digest("hex");
    const request = normalizeActionRequest({
      action_id: `sovereign-economy-${input.actionName}-${payloadDigest.slice(0, 16)}`,
      actor: { actor_id: input.actorId, actor_type: "human", tenant_id: "tamv", authenticated: true },
      action: {
        action_kind: `economy.${input.actionName}`,
        effect_class: input.effectClass,
        scope: "economy",
        target: input.target,
        arguments_digest: payloadDigest,
      },
      policy_digest: policyDigest,
      requested_at: nowIso,
      evidence_state: { policy_known: true, identity_verified: true, revocation_checked: true },
      human_approved_claim: false,
    });
    const decision = evaluateActionContract({
      request,
      policyKnown: true,
      policyAllows: true,
      identityVerified: true,
      revocationChecked: true,
      humanApprovalVerified: true,
      evaluated_at: nowIso,
    });
    await persistGovernanceReceipt({
      decision,
      effectState: "effect_confirmed",
      idempotencyKey: `sovereign-economy:${input.actionName}:${payloadDigest}`,
      tenantId: "tamv",
      principalId: input.actorId,
      agentId: "sovereign-economy-api",
      effectClass: input.effectClass,
      actionName: input.actionName,
      payload: input.payload,
    });
  } catch {
    // The ledger write is authoritative; a receipt outage is logged without leaking details.
    console.error(safeLog({ type: "economy_receipt", code: "receipt_unavailable" }));
  }
}

function errorStatus(error: unknown): { status: number; error: string } {
  if (error instanceof EconomyLedgerError) {
    const validationCodes = new Set([
      "INVALID_INPUT", "INVALID_SOURCE", "INVALID_EXTERNAL_ID", "INVALID_LINE", "INVALID_UNITS",
      "INVALID_PRICE", "INVALID_COST", "INVALID_FEE", "INVALID_CURRENCY", "INVALID_OCCURRED_AT",
      "INVALID_STATUS", "INVALID_PERIOD_MONTH", "INVALID_DESCRIPTION", "INVALID_AMOUNT", "AMOUNT_OVERFLOW",
    ]);
    return { status: validationCodes.has(error.code) ? 422 : 503, error: error.code };
  }
  if (error instanceof EconomyError) {
    return { status: 422, error: error.code };
  }
  return { status: 503, error: "economy_storage_unavailable" };
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-economy-get", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const authorization = await authorizeAdmin(request);
  if ("response" in authorization) return authorization.response;

  const url = new URL(request.url);
  const view = url.searchParams.get("view") ?? "snapshot";
  if (view === "catalog") {
    return Response.json(
      { ok: true, schema: ECONOMY_SCHEMA, catalogStatus: "proposed", lines: REVENUE_CATALOG },
      { headers },
    );
  }
  const monthParam = url.searchParams.get("month");
  const currencyParam = url.searchParams.get("currency");
  try {
    if (view === "entries") {
      const entries = await listRevenueEntries({
        limit: Number(url.searchParams.get("limit") ?? "50"),
        ...(monthParam ? { month: monthParam } : {}),
        ...(currencyParam ? { currency: currencyParam } : {}),
        ...(url.searchParams.get("lineId") ? { lineId: url.searchParams.get("lineId") as string } : {}),
      });
      return Response.json({ ok: true, schema: ECONOMY_SCHEMA, entries }, { headers });
    }
    if (view !== "snapshot") {
      return Response.json({ error: "invalid_view" }, { status: 422, headers });
    }
    if (monthParam !== null && !MONTH_PATTERN.test(monthParam)) {
      return Response.json({ error: "invalid_month" }, { status: 422, headers });
    }
    if (currencyParam !== null && !CURRENCY_PATTERN.test(currencyParam)) {
      return Response.json({ error: "invalid_currency" }, { status: 422, headers });
    }
    const snapshot = await getEconomySnapshot({
      ...(monthParam ? { month: monthParam } : {}),
      ...(currencyParam ? { currency: currencyParam } : {}),
    });
    return Response.json({ ok: true, snapshot }, { headers });
  } catch (error) {
    const mapped = errorStatus(error);
    if (mapped.status >= 500) console.error(safeLog({ type: "economy_query", code: mapped.error }));
    return Response.json({ error: mapped.error }, { status: mapped.status, headers });
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-economy-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const authorization = await authorizeAdmin(request);
  if ("response" in authorization) return authorization.response;
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "origin_not_allowed" }, { status: 403, headers });
  }

  let body: unknown;
  try {
    body = await readJsonBody(request, 16_384);
  } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413
        : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return Response.json({ error: "invalid_request_body" }, { status, headers });
  }
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "invalid_request", issues: parsed.error.issues.map((issue) => issue.path.join(".") || "body") }, { status: 422, headers });
  }

  try {
    if (parsed.data.action === "record") {
      const input = parsed.data;
      const result = await recordRevenueEvent({
        source: input.source,
        externalId: input.externalId,
        lineId: input.lineId,
        units: input.units,
        priceMinor: input.priceMinor,
        ...(input.unitCostMinor !== undefined ? { unitCostMinor: input.unitCostMinor } : {}),
        ...(input.paymentFeeMinor !== undefined ? { paymentFeeMinor: input.paymentFeeMinor } : {}),
        ...(input.currency ? { currency: input.currency } : {}),
        ...(input.occurredAt ? { occurredAt: new Date(input.occurredAt) } : {}),
        ...(input.metadata ? { metadata: input.metadata } : {}),
      });
      await recordAdminReceipt({
        actorId: authorization.userId,
        actionName: "ledger.record",
        target: result.entry.id,
        effectClass: "payment",
        payload: {
          ledgerEntryId: result.entry.id,
          source: result.entry.source,
          externalId: result.entry.externalId,
          lineId: result.entry.lineId,
          units: result.entry.units,
          totalMinor: result.entry.totalMinor,
          currency: result.entry.currency,
          recorded: result.recorded,
        },
      });
      return Response.json({ ok: true, ...result }, { status: result.recorded ? 201 : 200, headers });
    }

    const input = parsed.data;
    const fixedCost = await recordFixedCost({
      periodMonth: input.periodMonth,
      ...(input.lineId !== undefined ? { lineId: input.lineId } : {}),
      description: input.description,
      amountMinor: input.amountMinor,
      ...(input.currency ? { currency: input.currency } : {}),
      createdBy: authorization.userId,
    });
    await recordAdminReceipt({
      actorId: authorization.userId,
      actionName: "fixed_cost.record",
      target: fixedCost.id,
      effectClass: "internal_write",
      payload: {
        fixedCostId: fixedCost.id,
        periodMonth: fixedCost.periodMonth,
        lineId: fixedCost.lineId,
        amountMinor: fixedCost.amountMinor,
        currency: fixedCost.currency,
      },
    });
    return Response.json({ ok: true, fixedCost }, { status: 201, headers });
  } catch (error) {
    const mapped = errorStatus(error);
    if (mapped.status >= 500) console.error(safeLog({ type: "economy_write", code: mapped.error }));
    return Response.json({ error: mapped.error }, { status: mapped.status, headers });
  }
}

export type EconomyLineModel = RevenueModel;
