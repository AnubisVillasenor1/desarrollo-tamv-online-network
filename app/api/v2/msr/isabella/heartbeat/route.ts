// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { NextRequest, NextResponse } from "next/server";
import { getMeshStatus, ingestHeartbeat, type SignedHeartbeat } from "@/lib/isabella/heartbeat";
import { getRuntimeConfig } from "@/lib/isabella/runtime";
import { HeartbeatSchema } from "@/lib/isabella/schemas";
import { store } from "@/lib/isabella/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const cfg = getRuntimeConfig();
  if (!cfg) return NextResponse.json({ error: "ISABELLA_NOT_CONFIGURED" }, { status: 503 });
  let hb: SignedHeartbeat;
  try { hb = HeartbeatSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 }); }
  try {
    const r = await ingestHeartbeat(store, hb, cfg.nodeKeys, new Date());
    return NextResponse.json(r, { status: r.accepted ? 200 : 401 });
  } catch {
    return NextResponse.json({ error: "EXECUTION_FAILED" }, { status: 500 });
  }
}

export async function GET(): Promise<NextResponse> {
  try {
    const m = await getMeshStatus(store, new Date());
    return NextResponse.json({ operational: m.operational, stale: m.stale, verified: 7 - m.stale.length, required: 7 });
  } catch {
    return NextResponse.json({ operational: false, error: "EXECUTION_FAILED" }, { status: 500 });
  }
}
