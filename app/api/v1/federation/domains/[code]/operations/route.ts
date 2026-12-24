import { NextResponse } from "next/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { executeFederationDomainOperation, isFederationCode, DomainOperationError } from "@/lib/federation/domain-operations";
import { recordFederationDomainOperation } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationProblem, readFederationJson, requireFederationSession } from "@/lib/federation/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request, context: { params: Promise<{ code: string }> }): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-federation-domain-operation-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const actor = await requireFederationSession(request);
  if (actor instanceof Response) return actor;
  const { code: rawCode } = await context.params;
  if (!isFederationCode(rawCode)) {
    return federationProblem(404, "FEDERATION_NOT_FOUND", "La federación solicitada no pertenece al perfil operativo F1–F7.");
  }
  const input = await readFederationJson(request, 16 * 1024);
  if (input instanceof Response) return input;
  try {
    const data = executeFederationDomainOperation(rawCode, input, { actorRole: actor.role });
    const requestObject = Object.assign({}, input);
    const resultObject = Object.assign({}, data);
    const receipt = await recordFederationDomainOperation({
      federationCode: rawCode,
      actorUserId: actor.userId,
      operation: String((input as { operation?: unknown }).operation),
      request: requestObject,
      result: resultObject,
    });
    return NextResponse.json({
      success: true,
      data: {
        ...resultObject,
        auditReceipt: {
          eventId: receipt.eventId,
          sequence: receipt.sequence,
          digest: receipt.digest,
          requestSha256: receipt.requestSha256,
          resultSha256: receipt.resultSha256,
        },
      },
    }, { status: 200, headers: FEDERATION_NO_STORE });
  } catch (error) {
    if (error instanceof DomainOperationError) {
      const rawOperation = input && typeof input === "object" && "operation" in input
        ? (input as { operation?: unknown }).operation
        : undefined;
      const operation = typeof rawOperation === "string" && /^[a-z][a-z0-9.-]{2,79}$/u.test(rawOperation)
        ? rawOperation
        : "request.invalid";
      try {
        await recordFederationDomainOperation({
          federationCode: rawCode,
          actorUserId: actor.userId,
          operation,
          request: Object.assign({}, input),
          result: { code: error.code, status: error.status },
          outcome: "rejected",
          errorCode: error.code,
        });
      } catch {
        return federationProblem(503, "DOMAIN_OPERATION_AUDIT_UNAVAILABLE", "No se pudo registrar el rechazo en el ledger federativo.");
      }
      return federationProblem(error.status, error.code, error.message);
    }
    return federationProblem(503, "FEDERATION_DOMAIN_OPERATION_FAILED", "No fue posible ejecutar el contrato de dominio.");
  }
}
