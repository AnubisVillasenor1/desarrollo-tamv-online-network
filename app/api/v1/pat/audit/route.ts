import { NextResponse } from "next/server";
import { getAppRole, getRequestSession } from "@/lib/auth-helpers";
import { listPatProcessingEvents } from "@/lib/pat/store";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-pat-audit-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getRequestSession(request.headers);
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false, error: "AUTH_REQUIRED" }, { status: 401, headers: HEADERS });
  }
  const role = await getAppRole(session.user.id);
  if (role !== "admin") {
    return NextResponse.json({ ok: false, error: "ADMIN_REQUIRED" }, { status: 403, headers: HEADERS });
  }
  const value = Number(new URL(request.url).searchParams.get("limit") ?? "100");
  const limit = Number.isSafeInteger(value) && value >= 1 && value <= 500 ? value : 100;
  try {
    const events = await listPatProcessingEvents(limit);
    return NextResponse.json({
      ok: true,
      events,
      semantics: "append-only processing evidence; not a legal certification",
    }, { headers: HEADERS });
  } catch {
    return NextResponse.json({ ok: false, error: "PAT_SCHEMA_NOT_APPLIED" }, { status: 503, headers: HEADERS });
  }
}
