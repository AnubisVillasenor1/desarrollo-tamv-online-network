import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function equalSecret(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-citemesh-internal-maintenance-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const secret = process.env.CRON_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    return NextResponse.json(
      { success: false, code: "CITEMESH_MAINTENANCE_NOT_CONFIGURED" },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
  const authorization = request.headers.get("authorization") ?? "";
  const expected = "Bearer " + secret;
  if (!equalSecret(authorization, expected)) {
    return NextResponse.json(
      { success: false, code: "CRON_AUTH_REQUIRED" },
      { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const samples = await client.query(
        `DELETE FROM public.citemesh_media_quality_samples
          WHERE sample_at < clock_timestamp() - interval '90 days'`,
      );
      const nonces = await client.query(
        `DELETE FROM public.citemesh_sfu_heartbeat_nonces
          WHERE expires_at <= clock_timestamp()`,
      );
      await client.query("COMMIT");
      return NextResponse.json({
        success: true,
        data: {
          ranAt: new Date().toISOString(),
          retentionDays: 90,
          deletedQualitySamples: samples.rowCount ?? 0,
          deletedHeartbeatNonces: nonces.rowCount ?? 0,
        },
      }, { headers: { "Cache-Control": "no-store, max-age=0" } });
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch { /* keep original error */ }
      throw error;
    } finally {
      client.release();
    }
  } catch {
    return NextResponse.json(
      { success: false, code: "CITEMESH_MAINTENANCE_FAILED" },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
