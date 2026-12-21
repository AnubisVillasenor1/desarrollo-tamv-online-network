import registry from "@/docs/governance/evolution-registry.json";
import { buildEvolutionRegistryResponse } from "@/lib/governance/evolution-api-response";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "governance-evolution-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return buildEvolutionRegistryResponse(request, registry, process.env.TAMV_EVOLUTION_API_TOKEN);
}
