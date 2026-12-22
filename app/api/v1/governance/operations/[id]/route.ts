import { readOperationById } from "@/lib/governance/operation-read";
import { respondWithOperation } from "@/lib/governance/operation-read-http";
import { apiError } from "@/lib/http";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const revalidate = 0;

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u;

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-governance-operations-id-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { id } = await context.params;
  if (!SAFE_ID.test(id)) return apiError("Identificador de operación inválido.", 400);
  return respondWithOperation(request, (client) => readOperationById(client, id));
}
