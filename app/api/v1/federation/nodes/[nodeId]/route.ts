import { NextResponse } from "next/server";
import { revokeFederationNode } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationRuntimeError, federationProblem, requireFederationAdmin } from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type Context = { params: Promise<{ nodeId: string }> };

export async function DELETE(request: Request, context: Context): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  const limited = await enforcePublicRateLimit(request, { scope: "federation-node-revoke", limit: 10, windowMs: 60_000 });
  if (limited) return limited;
  const { nodeId } = await context.params;
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u.test(nodeId)) {
    return federationProblem(400, "NODE_ID_INVALID", "Identificador de nodo inválido.");
  }
  try {
    await revokeFederationNode(nodeId, operator.userId);
    return NextResponse.json({ success: true, data: { nodeId, status: "revoked" } }, { headers: FEDERATION_NO_STORE });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
