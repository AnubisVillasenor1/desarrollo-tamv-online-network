import { z } from "zod";
import { authorize } from "@/lib/governance/record-auth";
import path from "node:path";
import { NextResponse } from "next/server";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { apiError, readJsonBody, RequestBodyError } from "@/lib/http";
import { JsonlEvidenceGraphStore, EVIDENCE_NODE_KINDS, EVIDENCE_STATUSES } from "@/lib/evidence/graph";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const recordSchema = z.object({
  kind: z.enum(EVIDENCE_NODE_KINDS),
  status: z.enum(EVIDENCE_STATUSES),
  ref: z.string().trim().min(3).max(500),
  title: z.string().trim().min(3).max(300),
  actor: z.string().trim().min(1).max(200).optional(),
  metadata: z.record(z.string(), z.json()).optional(),
}).strict();

async function getStore() {
  const mode = (process.env.TAMV_EVIDENCE_GRAPH_STORE?.trim() || "file").toLowerCase();
  if (mode === "db") {
    const mod = await import("@/lib/evidence/graph-db");
    return new mod.PgEvidenceGraphStore();
  }
  if (mode !== "file") throw new Error("INVALID_STORE_MODE");
  const file = process.env.TAMV_EVIDENCE_GRAPH_FILE?.trim() || "./data/security/evidence-graph.jsonl";
  return new JsonlEvidenceGraphStore(path.resolve(/* turbopackIgnore: true */ file));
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
    const tail = records.slice(-20).map((r) => ({ id: r.id, kind: r.kind, ref: r.ref, title: r.title, status: r.status, at: r.at, hash: r.hash, sealed: Boolean(r.integrity?.signature) }));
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
    if (error instanceof RequestBodyError) return apiError(error.message, error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400);
    return apiError("Invalid request body", 400);
  }
  const parsed = recordSchema.safeParse(body);
  if (!parsed.success) return apiError("Invalid evidence record", 400);
  const record = parsed.data;
  try {
    const store = await getStore();
    const existing = await store.verify();
    if (!existing.ok) return NextResponse.json({ ok: false, error: "EVIDENCE_CHAIN_INVALID", verification: existing }, { status: 409, headers: { "Cache-Control": "no-store" } });
    const appended = await store.append(record);
    return NextResponse.json({ ok: true, record: { id: appended.id, hash: appended.hash, prevHash: appended.prevHash, at: appended.at, sealed: Boolean(appended.integrity?.signature) } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError("Evidence graph unavailable", 503);
  }
}
