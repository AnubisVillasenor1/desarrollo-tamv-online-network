import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { msrReceipts } from "@/lib/db/schema/msr-v2";
import { and, eq } from "drizzle-orm";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function problem(status: number, code: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    { status, headers: { ...NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v2-msr-receipts-id-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return problem(503, "AUTH_UNAVAILABLE", "No fue posible comprobar la sesión.");
  }
  if (!session?.user) return problem(401, "AUTH_REQUIRED", "Inicia sesión para consultar el recibo.");

  const { id } = await context.params;
  if (!/^MSR-RECEIPT-V2-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(id)) {
    return problem(400, "RECEIPT_ID_INVALID", "El identificador del recibo no es un UUID v4 válido.");
  }

  try {
    const rows = await db.select({
      id: msrReceipts.id,
      receipt: msrReceipts.receipt,
      evidenceState: msrReceipts.evidenceState,
      createdAt: msrReceipts.createdAt,
    }).from(msrReceipts).where(and(
      eq(msrReceipts.id, id),
      eq(msrReceipts.principalId, session.user.id),
      eq(msrReceipts.tenantId, "default"),
    )).limit(1);

    const row = rows[0];
    if (!row) return problem(404, "RECEIPT_NOT_FOUND", "No se encontró un recibo accesible para esta cuenta.");
    return NextResponse.json({
      receipt: row.receipt,
      evidence_state: row.evidenceState,
      stored_at: row.createdAt.toISOString(),
      access_model: "owner_only",
    }, { headers: { ...NO_STORE, "Content-Type": "application/json; charset=utf-8" } });
  } catch {
    return problem(503, "MSR_PERSISTENCE_UNAVAILABLE", "No fue posible consultar el ledger MSR.");
  }
}
