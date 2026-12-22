import { getPublicHcuGraph, PublicCollectionLimitError, PUBLIC_HCU_DOMAIN_LIMIT } from "@/lib/research/queries"
import { HCU_MODEL_VERSION } from "@/lib/hcu/model"
import { HCU_FEDERATION_MODEL_VERSION, getHcuFederationModel } from "@/lib/hcu/federation-model"
import { canonicalJson, sha3_512 } from "@/lib/research/provenance"
import { MAX_PUBLIC_HCU_ATOMS, MAX_PUBLIC_HCU_EDGES } from "@/lib/hcu/budget"
import { apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-hcu-graph-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const requestedProfile = new URL(request.url).searchParams.get("profile")
    if (requestedProfile !== null && requestedProfile !== "federations-v1" && requestedProfile !== "public-graph-v1") {
      return apiJson({ error: "Perfil de grafo HCU no reconocido.", code: "hcu_profile_invalid" }, 400)
    }
    const useFederationProfile = requestedProfile === "federations-v1"
    const { domains, atoms, edges } = useFederationProfile ? getHcuFederationModel() : await getPublicHcuGraph()
    const snapshot = {
      domains: domains.map(({ id, nameEs, nameEn, descriptionEs, descriptionEn, sortOrder }) => ({ id, nameEs, nameEn, descriptionEs, descriptionEn, sortOrder })),
      atoms: atoms.map(({ id, domainId, nameEs, nameEn, descriptionEs, descriptionEn, influenceX, riskY, evidenceZ, isProvisional, isQuarantined }) => ({ id, domainId, nameEs, nameEn, descriptionEs, descriptionEn, influenceX, riskY, evidenceZ, isProvisional, isQuarantined })),
      edges: edges.map(({ id, sourceAtomIds, targetAtomIds, weight, sign, delayYears, tqafLevel, evidenceStatus, sourceTitle, sourceUrl }) => ({ id, sourceAtomIds, targetAtomIds, weight, sign, delayYears, tqafLevel, evidenceStatus, sourceTitle, sourceUrl })),
    }
    const digest = sha3_512(canonicalJson({
      modelProfile: useFederationProfile ? "federations-v1" : "public-graph-v1",
      profileVersion: useFederationProfile ? HCU_FEDERATION_MODEL_VERSION : HCU_MODEL_VERSION,
      domains: [...snapshot.domains].sort((left, right) => left.id.localeCompare(right.id)),
      atoms: [...snapshot.atoms].sort((left, right) => left.id.localeCompare(right.id)),
      edges: [...snapshot.edges].sort((left, right) => left.id.localeCompare(right.id)),
    }))
    return apiJson({
      version: "1.0",
      modelVersion: useFederationProfile ? HCU_FEDERATION_MODEL_VERSION : HCU_MODEL_VERSION,
      modelProfile: useFederationProfile ? "federations-v1" : "public-graph-v1",
      ...snapshot,
      limits: { domains: PUBLIC_HCU_DOMAIN_LIMIT, atoms: MAX_PUBLIC_HCU_ATOMS, edges: MAX_PUBLIC_HCU_EDGES },
      integrity: { algorithm: "SHA3-512", digest, scope: "public graph snapshot", externalAnchor: false },
      caveat: useFederationProfile
        ? "El perfil federations-v1 es un modelo sintético y provisional para cubrir las siete federaciones canónicas. Sus parámetros no son mediciones ni calibración empírica; no se ha aplicado a la base de datos. La huella es local, no una firma ni un anclaje externo."
        : "El grafo público organiza hipótesis y parámetros documentados; no es un mapa causal validado ni una medición de impacto. La huella no es una firma ni un anclaje externo.",
    })
  } catch (error) {
    if (error instanceof PublicCollectionLimitError) {
      return apiJson({ error: "El mapa HCU supera el límite operativo; no se devuelve un grafo truncado.", code: "hcu_public_limit_exceeded" }, 503)
    }
    return apiJson({ error: "El mapa HCU no está disponible." }, 503)
  }
}
