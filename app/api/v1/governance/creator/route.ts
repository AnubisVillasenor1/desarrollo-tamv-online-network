import { z } from "zod";
import { authorize } from "@/lib/governance/record-auth";
import path from "node:path";
import { NextResponse } from "next/server";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { apiError, readJsonBody, RequestBodyError } from "@/lib/http";
import { JsonlCreatorGovernanceStore } from "@/lib/governance/creator/store";
import { CREATOR_DECISIONS, CREATOR_PHASES, validateCreatorRecord } from "@/lib/governance/creator/contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recordSchema = z.object({
  id: z.string().trim().min(3).max(64),
  phase: z.enum(CREATOR_PHASES),
  actor: z.string().trim().min(2).max(200),
  decision: z.enum(CREATOR_DECISIONS).optional(),
  reason: z.string().trim().min(3).max(4096),
  evidenceRef: z.string().trim().min(1).max(500).optional(),
  at: z.iso.datetime({ offset: true }).optional(),
}).strict();

async function getStore() {
  const mode = (process.env.TAMV_CREATOR_GOVERNANCE_STORE?.trim() || "file").toLowerCase();
  if (mode === "db") {
    const mod = await import("@/lib/governance/creator/store-db");
    return new mod.PgCreatorGovernanceStore();
  }
  if (mode !== "file") throw new Error("INVALID_STORE_MODE");
  const file = process.env.TAMV_CREATOR_GOVERNANCE_FILE?.trim() || "./data/security/creator-governance.jsonl";
  return new JsonlCreatorGovernanceStore(path.resolve(/* turbopackIgnore: true */ file));
}

export async function GET(request: Request) {
  const rl = await enforcePublicRateLimit(request, { scope: "governance-creator-get", limit: 60, windowMs: 60_000 });
  if (rl) return rl;
  if (!authorize(request)) return apiError("Unauthorized", 401);
  try {
    const store = await getStore();
    const verification = await store.verify();
    const records = await store.readAll();
    const tail = records.slice(-20).reverse().map((r) => ({ id: r.id, phase: r.phase, actor: r.actor, decision: r.decision, reason: r.reason, at: r.at, hash: r.hash }));
    return NextResponse.json({ ok: verification.ok, verification, count: records.length, tail }, { status: verification.ok ? 200 : 409, headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError("Creator governance unavailable", 503);
  }
}

export async function POST(request: Request) {
  const rl = await enforcePublicRateLimit(request, { scope: "governance-creator-post", limit: 20, windowMs: 60_000 });
  if (rl) return rl;
  if (!authorize(request)) return apiError("Unauthorized", 401);
  let body: unknown;
  try { body = await readJsonBody(request, 16_384); }
  catch (error) { if (error instanceof RequestBodyError) return apiError(error.message, error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400); return apiError("Invalid request body", 400); }
  const parsed = recordSchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid creator record", 400);
  const rec = { ...parsed.data, at: parsed.data.at ?? new Date().toISOString() };
  if (!validateCreatorRecord(rec).ok) return apiError("Invalid creator record", 400);
  try {
    const store = await getStore();
    const v = await store.verify();
    if (!v.ok) return NextResponse.json({ ok: false, error: "CHAIN_INVALID", verification: v }, { status: 409, headers: { "Cache-Control": "no-store" } });
    const appended = await store.append(rec);
    return NextResponse.json({ ok: true, record: { id: appended.id, hash: appended.hash, prevHash: appended.prevHash, at: appended.at } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "23505") {
      return apiError("Duplicate creator record", 409);
    }
    return apiError("Creator governance unavailable", 503);
  }
}
