import { createHash } from "node:crypto"
import {
  claimsRegister as claimsRegisterJson,
  externalDiscoveryRegister as discoveryRegisterJson,
  relatedPublicRepositories as repositoryCatalogJson,
  sourceRegister as sourceRegisterJson,
} from "@/docs/encyclopedia/evidence/public-knowledge-graph-inputs"
import bibliographyIndexJson from "@/data/governance/digital-sovereignty-bibliography.json"
import hcuFederationJson from "@/data/seed/hcu-federation-model.json"
import legacyHcuJson from "@/data/seed/hcu-graph.json"
import { buildPublicKnowledgeGraph, type ClaimsRegisterInput, type PublicGraphSupplements, type SourceRegisterInput } from "@/lib/knowledge/public-graph"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const revalidate = 300

/**
 * Public, read-only JSON-LD projection of curated claims, source metadata,
 * bibliography, repository catalogue, discovery records, and versioned HCU seeds.
 * Private content and full copyrighted source texts are not returned.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "public-knowledge-graph-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const graph = buildPublicKnowledgeGraph(
      sourceRegisterJson as SourceRegisterInput,
      claimsRegisterJson as ClaimsRegisterInput,
      {
        repositories: repositoryCatalogJson as NonNullable<PublicGraphSupplements["repositories"]>,
        discovery: discoveryRegisterJson as NonNullable<PublicGraphSupplements["discovery"]>,
        bibliography: bibliographyIndexJson as NonNullable<PublicGraphSupplements["bibliography"]>,
        hcuFederation: hcuFederationJson as NonNullable<PublicGraphSupplements["hcuFederation"]>,
        legacyHcu: legacyHcuJson as NonNullable<PublicGraphSupplements["legacyHcu"]>,
      },
    )
    const body = JSON.stringify(graph)
    const etag = `"${createHash("sha256").update(body).digest("hex")}"`
    const headers = new Headers({
      "Content-Type": "application/ld+json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
    })
    const conditionalTags = request.headers.get("if-none-match")?.split(",").map((tag) => tag.trim()) ?? []
    if (conditionalTags.some((tag) => tag === "*" || tag.replace(/^W\//, "") === etag)) {
      return new Response(null, { status: 304, headers })
    }
    return new Response(body, { status: 200, headers })
  } catch {
    return Response.json(
      { error: "public_knowledge_graph_unavailable", message: "The public evidence registers could not be validated." },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*" } },
    )
  }
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, If-None-Match",
      "Access-Control-Max-Age": "86400",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
