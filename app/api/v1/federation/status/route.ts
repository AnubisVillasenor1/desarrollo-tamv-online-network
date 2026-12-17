import { NextResponse } from "next/server";
import { readFederationRuntimeStatus, FEDERATION_PROFILE_ID, FEDERATION_PROFILE_VERSION } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationProblem, requireFederationSession } from "@/lib/federation/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request): Promise<Response> {
  const actor = await requireFederationSession(request);
  if (actor instanceof Response) return actor;
  try {
    const federations = await readFederationRuntimeStatus();
    const totalNodes = federations.reduce((sum, item) => sum + Number(item.registeredNodes ?? 0), 0);
    const liveNodes = federations.reduce((sum, item) => sum + Number(item.liveNodes ?? 0), 0);
    const missingLiveFederations = federations
      .filter((item) => Number(item.liveNodes ?? 0) < 1)
      .map((item) => String(item.code));
    return NextResponse.json({
      success: true,
      data: {
        profileId: FEDERATION_PROFILE_ID,
        profileVersion: FEDERATION_PROFILE_VERSION,
        federationCount: federations.length,
        registeredNodes: totalNodes,
        liveNodes,
        allFederationsPresent: federations.length === 7,
        allFederationsLive: federations.length === 7 && missingLiveFederations.length === 0,
        missingLiveFederations,
        // A healthy deployment needs >=1 live node in EVERY federation,
        // not merely seven nodes that may all belong to the same domain.
        operational: federations.length === 7 && missingLiveFederations.length === 0,
        federations,
      },
    }, { headers: FEDERATION_NO_STORE });
  } catch {
    return federationProblem(503, "FEDERATION_STATUS_UNAVAILABLE", "No se pudo leer el estado del plano federado. Comprueba que la migración 0047 esté aplicada.");
  }
}
