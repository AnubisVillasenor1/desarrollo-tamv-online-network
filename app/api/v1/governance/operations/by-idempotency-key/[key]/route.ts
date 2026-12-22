import { readOperationByIdempotencyKey } from "@/lib/governance/operation-read";
import { respondWithOperation } from "@/lib/governance/operation-read-http";
import { apiError } from "@/lib/http";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/u;

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-governance-operations-by-idempotency-key-key-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { key } = await context.params;
  const url = new URL(request.url);
  const tenantId = url.searchParams.get("tenantId") ?? "";
  const operationName = url.searchParams.get("operationName") ?? "";
  if (!IDEMPOTENCY_KEY.test(key) || !SAFE_ID.test(tenantId) || !SAFE_ID.test(operationName)) {
    return apiError("La clave de idempotencia requiere tenantId y operationName válidos.", 400);
  }
  return respondWithOperation(request, (client) =>
    readOperationByIdempotencyKey(client, { tenantId, operationName, idempotencyKey: key }),
  );
}
