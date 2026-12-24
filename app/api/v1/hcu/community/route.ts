import { NextResponse } from "next/server";
import { getCommunitySectorReport } from "@/lib/hcu/community-queries";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Sector Comunidad del HCU: métricas reales del foro, grupos y chats.
 * Sin base de datos responde 200 con `available: false` y métricas en null,
 * nunca con valores estimados.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "hcu-community-get", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const report = await getCommunitySectorReport();
  return NextResponse.json(report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
