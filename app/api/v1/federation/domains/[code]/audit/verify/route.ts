import { NextResponse } from "next/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { isFederationCode } from "@/lib/federation/domain-operations";
import { verifyFederationEventLedger } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationProblem, federationRuntimeError, requireFederationAdmin } from "@/lib/federation/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request, context: { params: Promise<{ code: string }> }): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-federation-ledger-verify-get", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const actor = await requireFederationAdmin(request);
  if (actor instanceof Response) return actor;
  const { code } = await context.params;
  if (!isFederationCode(code)) {
    return federationProblem(404, "FEDERATION_NOT_FOUND", "La federación solicitada no pertenece al perfil operativo F1–F7.");
  }
  try {
    const result = await verifyFederationEventLedger(code);
    return NextResponse.json({ success: result.valid, data: result }, {
      status: result.valid ? 200 : 409,
      headers: FEDERATION_NO_STORE,
    });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
