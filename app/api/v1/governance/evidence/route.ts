import { timingSafeEqual } from "node:crypto";
import path from "node:path";
import { NextResponse } from "next/server";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { apiError, readJsonBody, RequestBodyError } from "@/lib/http";
import { JsonlEvidenceGraphStore, type EvidenceNodeInput, EVIDENCE_NODE_KINDS, EVIDENCE_STATUSES } from "@/lib/evidence/graph";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getStore() {
  const file = process.env.TAMV_EVIDENCE_GRAPH_FILE?.trim() || "./data/security/evidence-graph.jsonl";
  return new JsonlEvidenceGraphStore(path.resolve(file));
}

function authorize(request: Request): boolean {
  const expected = process.env.TAMV_EVIDENCE_GRAPH_SECRET?.trim();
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

  const store = getStore();
  const verification = store.verify();
  if (!verification.ok) {
    return NextResponse.json({ ok: false, verification }, { status: 409, headers: { "Cache-Control": "no-store" } });
  }
  const records = store.readAll();
  const tail = records.slice(-20).map((r) => ({ id: r.id, kind: r.kind, ref: r.ref, title: r.title, status: r.status, at: r.at, hash: r.hash, sealed: Boolean(r.integrity?.signature) }));
  return NextResponse.json({ ok: true, verification, count: records.length, tail }, { headers: { "Cache-Control": "no-store" } });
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
  const record: EvidenceNodeInput = {
    kind: input.kind as EvidenceNodeInput["kind"],
    ref: String(input.ref ?? ""),
    title: String(input.title ?? ""),
    status: input.status as EvidenceNodeInput["status"],
    actor: typeof input.actor === "string" ? input.actor : undefined,
    metadata: (input.metadata && typeof input.metadata === "object" && !Array.isArray(input.metadata)) ? input.metadata as Record<string, unknown> : undefined,
  };
  if (!EVIDENCE_NODE_KINDS.includes(record.kind)) return apiError("Invalid kind", 400);
  if (!EVIDENCE_STATUSES.includes(record.status)) return apiError("Invalid status", 400);

  try {
    const store = getStore();
    const existing = store.verify();
    if (!existing.ok) return NextResponse.json({ ok: false, error: "EVIDENCE_CHAIN_INVALID", verification: existing }, { status: 409, headers: { "Cache-Control": "no-store" } });
    const appended = store.append(record);
    return NextResponse.json({ ok: true, record: { id: appended.id, hash: appended.hash, prevHash: appended.prevHash, at: appended.at, sealed: Boolean(appended.integrity?.signature) } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Could not append evidence", 400);
  }
}
