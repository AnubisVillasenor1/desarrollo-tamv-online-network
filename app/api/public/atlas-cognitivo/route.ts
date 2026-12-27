import { ATLAS_COGNITIVO_GRAPH, hypergraphSummary, reachableFrom } from "@/lib/atlas/hypergraph";
import { simulateAtlas } from "@/lib/atlas/simulation";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const revalidate = 300;

/** Atlas Cognitivo: hipergrafo validado; 503 fail-closed si no valida. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "public-atlas-cognitivo-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const summary = hypergraphSummary();
  if (summary.errors.length > 0) {
    return Response.json({ ok: false, error: "ATLAS_COGNITIVO_INVALID" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const from = new URL(request.url).searchParams.get("from");
  const known = from !== null && ATLAS_COGNITIVO_GRAPH.nodes.some((n) => n.id === from);
  const simulation = new URL(request.url).searchParams.get("simulation") === "0" ? null : simulateAtlas(ATLAS_COGNITIVO_GRAPH);
  return Response.json(
    { ok: true, summary, graph: ATLAS_COGNITIVO_GRAPH, reachable: known ? reachableFrom(ATLAS_COGNITIVO_GRAPH, from) : null, simulation },
    { headers: { "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } },
  );
}
