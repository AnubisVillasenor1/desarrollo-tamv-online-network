import { NextResponse } from "next/server";
import { getPatComplianceProfile, isPatJurisdiction, assertPatRightAllowed } from "@/lib/compliance/pat-jurisdiction";
import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { createPatDataSubjectRequest, listPatDataSubjectRequests, updatePatDataSubjectRequest } from "@/lib/pat/store";
import { isSameOriginRequest, readJsonBody } from "@/lib/http";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
function response(status: number, body: Record<string, unknown>) { return NextResponse.json(body, { status, headers: HEADERS }); }

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-pat-privacy-requests-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers); if (!session?.user?.id) return response(401, { ok: false, error: "AUTH_REQUIRED" });
  return response(200, { ok: true, requests: await listPatDataSubjectRequests(session.user.id) });
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-pat-privacy-requests-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return response(403, { ok: false, error: "ORIGIN_DENIED" });
  const session = await getRequestSession(request.headers); if (!session?.user?.id) return response(401, { ok: false, error: "AUTH_REQUIRED" });
  let body: unknown; try { body = await readJsonBody(request, 8192); } catch { return response(400, { ok: false, error: "INVALID_JSON" }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return response(422, { ok: false, error: "INVALID_BODY" });
  const value = body as Record<string, unknown>;
  const jurisdiction = typeof value.jurisdiction === "string" ? value.jurisdiction.trim().toUpperCase() : "";
  const requestType = typeof value.request_type === "string" ? value.request_type.trim().toLowerCase() : "";
  if (!isPatJurisdiction(jurisdiction)) return response(422, { ok: false, error: "INVALID_JURISDICTION" });
  try { assertPatRightAllowed(jurisdiction, requestType as never); } catch { return response(422, { ok: false, error: "INVALID_RIGHT" }); }
  try {
    const created = await createPatDataSubjectRequest(session.user.id, requestType, jurisdiction);
    return response(201, { ok: true, request: created, profile: getPatComplianceProfile(jurisdiction) });
  } catch { return response(503, { ok: false, error: "PAT_SCHEMA_NOT_APPLIED" }); }
}

export async function PATCH(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-pat-privacy-requests-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return response(403, { ok: false, error: "ORIGIN_DENIED" });
  const session = await getRequestSession(request.headers); if (!session?.user?.id) return response(401, { ok: false, error: "AUTH_REQUIRED" });
  if ((await getAppRole(session.user.id)) !== "admin") return response(403, { ok: false, error: "ADMIN_REQUIRED" });
  let body: unknown; try { body = await readJsonBody(request, 8192); } catch { return response(400, { ok: false, error: "INVALID_JSON" }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return response(422, { ok: false, error: "INVALID_BODY" });
  const value = body as Record<string, unknown>;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const status = typeof value.status === "string" ? value.status.trim() : "";
  const note = typeof value.note === "string" ? value.note.trim().slice(0, 2000) : undefined;
  if (!id || !["received","triage","in_progress","fulfilled","partially_fulfilled","denied","closed"].includes(status)) return response(422, { ok: false, error: "INVALID_REQUEST_UPDATE" });
  const updated = await updatePatDataSubjectRequest(id, status, note);
  if (!updated) return response(404, { ok: false, error: "REQUEST_NOT_FOUND" });
  return response(200, { ok: true, request: updated });
}
