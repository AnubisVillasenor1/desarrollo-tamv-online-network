import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { apiError, readJsonBody, RequestBodyError } from "@/lib/http";
import { JsonlEvidenceGraphStore, type EvidenceNodeInput, EVIDENCE_NODE_KINDS, EVIDENCE_STATUSES } from "@/lib/evidence/graph";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Store = {
  verify: () => Promise<any> | any;
  readAll: () => Promise<any[]> | any[];
  append: (input: EvidenceNodeInput, at?: string) => Promise<any> | any;
};

async function getStore(): Promise<Store> {
  const mode = (process.env.TAMV_EVIDENCE_GRAPH_STORE?.trim() || "file").toLowerCase();
  if (mode === "db") {
    const mod = await import("@/lib/evidence/graph-db");
    return new mod.PgEvidenceGraphStore();
  }
  const file = process.env.TAMV_EVIDENCE_GRAPH_FILE?.trim() || "./data/security/evidence-graph.jsonl";
  return new JsonlEvidenceGraphStore(path.resolve(file));
}

function authorize(request: Request): boolean {
  const expected = (process.env.TAMV_EVIDENCE_GRAPH_SECRET?.trim() || process.env.TAMV_GOVERNANCE_SECRET?.trim());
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
  const rateLimitResponse = await enforcePublicRateLimit(request, { scope: "governance-evidence-get", limit: 60, windowMs: 60_000 });
  if (rateLimitResponse) return rateLimitResponse;
  if (!authorize(request)) return apiError("Unauthorized", 401);

  try {
    const store = await getStore();
    const verification = await store.verify();
    if (!verification.ok) {
      return NextResponse.json({ ok: false, verification }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }
    const records = await store.readAll();
    const tail = records.slice(-20).map((r: any) => ({ id: r.id, kind: r.kind, ref: r.ref, title: r.title, status: r.status, at: r.at, hash: r.hash, sealed: Boolean(r.integrity?.signature) }));
    return NextResponse.json({ ok: true, verification, count: records.length, tail }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError("Evidence graph unavailable", 503);
  }
}

export async function POST(request: Request) {
  const rateLimitResponse = await enforcePublicRateLimit(request, { scope: "governance-evidence-post", limit: 20, windowMs: 60_000 });
  if (rateLimitResponse) return rateLimitResponse;
  if (!authorize(request)) return apiError("Unauthorized", 401);

  let body: unknown;
  try {
    body = await readJsonBody(request, 16_384);
  } catch (error) {
    if (error instanceof RequestBodyError) return apiError(error.message, error.code === "payload_too_large" ? 413 : 400);
    return apiError("Invalid request body", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return apiError("Invalid body", 400);
  const input = body as Record<string, unknown>;
  const kind = input.kind;
  const status = input.status;
  const ref = typeof input.ref === "string" ? input.ref.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (typeof kind !== "string" || !EVIDENCE_NODE_KINDS.includes(kind as EvidenceNodeInput["kind"])) return apiError("Invalid kind", 400);
  if (typeof status !== "string" || !EVIDENCE_STATUSES.includes(status as EvidenceNodeInput["status"])) return apiError("Invalid status", 400);
  if (ref.length < 3 || ref.length > 500) return apiError("Invalid ref", 400);
  if (title.length < 3 || title.length > 300) return apiError("Invalid title", 400);
  const record: EvidenceNodeInput = {
    kind: kind as EvidenceNodeInput["kind"],
    ref,
    title,
    status: status as EvidenceNodeInput["status"],
    actor: typeof input.actor === "string" ? input.actor.trim().slice(0, 200) : undefined,
    metadata: (input.metadata && typeof input.metadata === "object" && !Array.isArray(input.metadata)) ? input.metadata as Record<string, unknown> : undefined,
  };

  try {
    const store = await getStore();
    const existing = await store.verify();
    if (!existing.ok) return NextResponse.json({ ok: false, error: "EVIDENCE_CHAIN_INVALID", verification: existing }, { status: 409, headers: { "Cache-Control": "no-store" } });
    const appended = await store.append(record);
    return NextResponse.json({ ok: true, record: { id: appended.id, hash: appended.hash, prevHash: appended.prevHash, at: appended.at, sealed: Boolean(appended.integrity?.signature) } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Could not append evidence", 400);
  }
}
