import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { apiError, readJsonBody, RequestBodyError } from "@/lib/http";
import { JsonlCreatorGovernanceStore } from "@/lib/governance/creator/store";
import { CREATOR_DECISIONS, CREATOR_PHASES, type CreatorGovernanceRecord } from "@/lib/governance/creator/contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Store = {
  verify: () => Promise<any> | any;
  readAll: () => Promise<any[]> | any[];
  append: (input: CreatorGovernanceRecord) => Promise<any> | any;
};

async function getStore(): Promise<Store> {
  const mode = (process.env.TAMV_CREATOR_GOVERNANCE_STORE?.trim() || "file").toLowerCase();
  if (mode === "db") {
    const mod = await import("@/lib/governance/creator/store-db");
    return new mod.PgCreatorGovernanceStore();
  }
  const file = process.env.TAMV_CREATOR_GOVERNANCE_FILE?.trim() || "./data/security/creator-governance.jsonl";
  return new JsonlCreatorGovernanceStore(path.resolve(file));
}

function authorize(request: Request): boolean {
  const expected = (process.env.TAMV_EVIDENCE_GRAPH_SECRET?.trim() || process.env.TAMV_GOVERNANCE_SECRET?.trim()); // reuse governance secret
  if (!expected || expected.length < 32) return false;
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const configured = Buffer.from(expected, "utf8");
  if (supplied.length !== configured.length) return false;
  return timingSafeEqual(supplied, configured);
}

export async function GET(request: Request) {
  const rl = await enforcePublicRateLimit(request, { scope: "governance-creator-get", limit: 60, windowMs: 60_000 });
  if (rl) return rl;
  if (!authorize(request)) return apiError("Unauthorized", 401);
  const store = await getStore();
  const verification = await store.verify();
  const records = await store.readAll();
  const tail = records.slice(-20).reverse().map((r) => ({ id: r.id, phase: r.phase, actor: r.actor, decision: r.decision, reason: r.reason, at: r.at, hash: r.hash }));
  return NextResponse.json({ ok: verification.ok, verification, count: records.length, tail }, { status: verification.ok ? 200 : 409, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const rl = await enforcePublicRateLimit(request, { scope: "governance-creator-post", limit: 20, windowMs: 60_000 });
  if (rl) return rl;
  if (!authorize(request)) return apiError("Unauthorized", 401);
  let body: unknown;
  try { body = await readJsonBody(request, 16_384); }
  catch (error) { if (error instanceof RequestBodyError) return apiError(error.message, error.code === "payload_too_large" ? 413 : 400); return apiError("Invalid request body", 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return apiError("Invalid body", 400);
  const i = body as Record<string, unknown>;
  const phase = typeof i.phase === "string" ? i.phase : "";
  if (!CREATOR_PHASES.includes(phase as any)) return apiError("Invalid phase", 400);
  const decision = typeof i.decision === "string" ? i.decision : undefined;
  if (decision !== undefined && !CREATOR_DECISIONS.includes(decision as any)) return apiError("Invalid decision", 400);
  const rec: CreatorGovernanceRecord = {
    id: typeof i.id === "string" ? i.id.trim() : "",
    phase: phase as CreatorGovernanceRecord["phase"],
    actor: typeof i.actor === "string" ? i.actor.trim() : "",
    decision: decision as CreatorGovernanceRecord["decision"],
    reason: typeof i.reason === "string" ? i.reason.trim() : "",
    evidenceRef: typeof i.evidenceRef === "string" ? i.evidenceRef.trim() : undefined,
    at: typeof i.at === "string" ? i.at : new Date().toISOString(),
  };
  try {
    const store = await getStore();
    const v = await store.verify();
    if (!v.ok) return NextResponse.json({ ok: false, error: "CHAIN_INVALID", verification: v }, { status: 409, headers: { "Cache-Control": "no-store" } });
    const appended = await store.append(rec);
    return NextResponse.json({ ok: true, record: { id: appended.id, hash: appended.hash, prevHash: appended.prevHash, at: appended.at } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Could not append", 400);
  }
}
