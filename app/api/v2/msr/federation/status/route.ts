import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { auth } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/http";
import { readFederationRuntimeStatus } from "@/lib/msr/v2/federation-runtime";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v2-msr-federation-status-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ success: false, code: "ORIGIN_NOT_ALLOWED" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return NextResponse.json({ success: false, code: "AUTH_REQUIRED" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    const status = await readFederationRuntimeStatus(pool);
    return NextResponse.json({ success: true, data: status }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch {
    return NextResponse.json({ success: false, code: "MSR_F_STATUS_UNAVAILABLE" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
