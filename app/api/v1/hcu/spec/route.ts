import { getHcuSpecSnapshot } from "@/lib/hcu/governance-spec";
import { apiError, apiJson } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Especificacion HCU (pipeline L01-L14, maquina de estados, contradicciones).
 * Solo lectura, compute-only: no DB, no efectos externos, no certifica cumplimiento.
 */
export async function GET() {
  try {
    return apiJson(getHcuSpecSnapshot(), 200);
  } catch {
    return apiError("La especificacion HCU no esta disponible.", 503);
  }
}
