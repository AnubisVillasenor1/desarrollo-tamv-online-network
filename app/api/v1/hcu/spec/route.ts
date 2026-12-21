import { getHcuSpecSnapshot } from "@/lib/hcu/governance-spec";
import { apiError, apiJson } from "@/lib/http";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Especificacion HCU (pipeline L01-L14, maquina de estados, contradicciones).
 * Solo lectura, compute-only: no DB, no efectos externos, no certifica cumplimiento.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-hcu-spec-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    return apiJson(getHcuSpecSnapshot(), 200);
  } catch {
    return apiError("La especificacion HCU no esta disponible.", 503);
  }
}
