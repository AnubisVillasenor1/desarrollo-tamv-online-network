export const ISA_API_STAGES = [
  "normalization",
  "correlation",
  "authentication",
  "tenant_resolution",
  "schema_validation",
  "authorization",
  "crown",
  "moe_route",
  "sandbox",
  "veritas",
  "audit",
  "response",
] as const;

export type IsaApiStage = (typeof ISA_API_STAGES)[number];

export const TAP_ACT_TYPES = ["AI.QUERY", "AI.EXEC", "GOV.VOTE", "MSR.AWARD"] as const;

export function buildIsabellaUnifiedContract() {
  return {
    schema: "tamv.isabella.api.unified.v1",
    status: "partial",
    note: "Contrato unificado nativo de Isabella en TAMV. Mapea conceptos ISA-API/TAP a componentes reales implementados; no afirma ejecución completa de todas las etapas en todos los endpoints.",
    envelope: {
      success: { meta: ["request_id", "trace_id", "api_version", "timestamp"], data: "object|null", error: "null|object" },
      error: { code: "string", message: "string", correlation_id: "string", retryable: "boolean" },
    },
    stages: ISA_API_STAGES.map((stage) => ({ stage, mappedTo: stageMap(stage), implemented: stageImplemented(stage) })),
    tap: {
      actTypes: TAP_ACT_TYPES,
      implemented: "partial",
      note: "TAMV usa contratos/gates/evidencia nativos (mission/cognitive/HAAL/BookPI). No emite firmas TAP externas por defecto.",
    },
    surfaces: [
      { method: "GET", path: "/api/v1/isabella/status", purpose: "Activation/status declarativo" },
      { method: "GET", path: "/api/v1/isabella/capabilities", purpose: "Capabilities runtime" },
      { method: "GET", path: "/api/v1/isabella/manifest", purpose: "Manifest/runtime" },
      { method: "GET", path: "/api/v1/isabella/catalog", purpose: "Catálogo unificado de endpoints Isabella" },
      { method: "POST", path: "/api/v1/isabella/mission/plan", purpose: "Plan de misión gobernada" },
      { method: "POST", path: "/api/v1/isabella/cognitive/decision", purpose: "Decisión cognitiva determinista/fail-closed" },
      { method: "POST", path: "/api/v1/isabella/cognitive/tina-plan", purpose: "Ruta TINA + misión + cognitive + evidencia" },
      { method: "GET", path: "/api/v1/isabella/haal/contract", purpose: "Contrato HAAL" },
      { method: "POST", path: "/api/v1/isabella/haal/execute", purpose: "Ejecución HAAL determinista (policy-gated)" },
      { method: "GET", path: "/api/v1/isabella/haal/journal", purpose: "Journal HAAL (file)" },
      { method: "POST", path: "/api/v1/isabella/haal/journal/sync", purpose: "Sync journal HAAL a DB (guarded)" },
      { method: "GET", path: "/api/v1/observability/insights", purpose: "Insights nativos TAMV (integridad+métricas)" },
      { method: "GET", path: "/api/v1/observability/metrics", purpose: "Métricas custom nativas" },
    ],
  };
}

function stageMap(stage: IsaApiStage): string {
  switch (stage) {
    case "normalization": return "input validation/zod + route normalization";
    case "correlation": return "traceId/requestId generation";
    case "authentication": return "ISA bearer/session gates where configured";
    case "tenant_resolution": return "tenant/context fields (partial)";
    case "schema_validation": return "zod/contracts";
    case "authorization": return "policy/capability gates + fail-closed";
    case "crown": return "governance decision / hypercore policy checks";
    case "moe_route": return "cognitive/tina routing (native deterministic)";
    case "sandbox": return "HAAL admission/budget (control-plane) / not OS sandbox";
    case "veritas": return "integrity/hash-chain/verification endpoints";
    case "audit": return "mission/HAAL/evidence journals";
    case "response": return "json envelope + no-store";
  }
}

function stageImplemented(stage: IsaApiStage): "implemented" | "partial" | "mapped" {
  if (stage === "normalization" || stage === "correlation" || stage === "schema_validation" || stage === "response") return "implemented";
  if (stage === "authentication" || stage === "authorization" || stage === "audit" || stage === "moe_route") return "partial";
  return "mapped";
}
