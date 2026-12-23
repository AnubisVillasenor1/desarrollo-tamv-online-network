import { apiJson } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { buildTrkiContract } from "@/lib/trki/contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-trki-contract-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return apiJson({ ok: true, data: buildTrkiContract() }, 200);
}
