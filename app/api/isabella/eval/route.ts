import { contractHeaders, elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { loadCorpus } from "@/lib/isabella/api";
import { runIsabellaEval } from "@/lib/isabella/eval";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * Evaluación reproducible del ML local de Isabella (solo lectura).
 * Los números describen esta instancia y este corpus; no afirman veracidad
 * ni rendimiento de producción. Costosa en CPU: límite estricto.
 */
export async function GET(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-eval",
    limit: 6,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));

  try {
    const corpus = loadCorpus(process.cwd());
    if (!corpus) {
      return Response.json(
        { success: false, requestId, error: { code: "CORPUS_MISSING", message: "El corpus local no estǭ disponible." } },
        { status: 503, headers: contractHeaders(requestId, elapsedMs(started)) },
      );
    }
    const report = runIsabellaEval(corpus, { rounds: 1 });
    return Response.json(
      { success: true, requestId, data: { scope: "local-instance", evidenceLevel: "observed", report } },
      { status: 200, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  } catch {
    return Response.json(
      { success: false, requestId, error: { code: "EVAL_UNAVAILABLE", message: "La evaluación local no está disponible." } },
      { status: 503, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }
}
