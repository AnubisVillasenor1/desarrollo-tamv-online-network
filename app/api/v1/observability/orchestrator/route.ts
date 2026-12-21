import { readFederationRuntimeStatus } from "@/lib/federation/heptafederation-runtime"
import { apiJson } from "@/lib/http"
import { loadModelConfig, resolveIsabellaModelId } from "@/lib/isabella/model"
import {
  buildOrchestratorSnapshot,
  parseFederationStatusRows,
  validateOrchestratorSnapshot,
} from "@/lib/operations/orchestrator-snapshot"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

/**
 * Instantánea operativa del orquestador: estado de configuración de IA,
 * liveness federada persistida y altura de evidencia. Si la base de datos no
 * responde, la instantánea se publica con los campos en null/desconocido en
 * lugar de inventar valores.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-observability-orchestrator-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  let federationStatus: Array<Record<string, unknown>> | null = null
  try {
    federationStatus = await readFederationRuntimeStatus()
  } catch {
    federationStatus = null
  }

  const modelConfig = loadModelConfig(process.env)
  let modelId: string | null = null
  try {
    modelId = resolveIsabellaModelId(process.env)
  } catch {
    modelId = null
  }

  const snapshot = buildOrchestratorSnapshot({
    federationStatus: parseFederationStatusRows(federationStatus),
    modelConfigOk: modelConfig.ok,
    modelId,
    capturedAt: new Date().toISOString(),
  })

  const errors = validateOrchestratorSnapshot(snapshot)
  if (errors.length > 0) {
    return apiJson({ ok: false, error: "ORCHESTRATOR_SNAPSHOT_INVALID" }, 503)
  }
  return apiJson({ ok: true, ...snapshot }, 200)
}
