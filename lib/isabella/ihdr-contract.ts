export type IhdrStatus = "specified" | "partial" | "implemented" | "not_implemented";

export const IHDR_FEDERATIONS = [
  { id: "F1", name: "Identity/Security", runtimeA: "Identity Intelligence", runtimeB: "Sovereign Guardian" },
  { id: "F2", name: "Scientific/Knowledge", runtimeA: "Scientific Intelligence", runtimeB: "Research Continuity" },
  { id: "F3", name: "Media/Evidence", runtimeA: "Multimodal Processing", runtimeB: "Evidence Preservation" },
  { id: "F4", name: "Cognitive/Execution", runtimeA: "Cognitive HyperCore", runtimeB: "Autonomous Reasoning" },
  { id: "F5", name: "Collaboration/Privacy", runtimeA: "Collaborative Intelligence", runtimeB: "Privacy Guardian" },
  { id: "F6", name: "Ops/Prediction", runtimeA: "Predictive Intelligence", runtimeB: "Operational Observer" },
  { id: "F7", name: "Federation/Survival", runtimeA: "Federation Intelligence", runtimeB: "Island Survival Core" },
] as const;

export const ISRK_MINIMUM_CAPABILITIES = [
  "service_identity",
  "local_policy_verifier",
  "capability_catalog",
  "basic_cpu_executor",
  "authorized_local_storage",
  "integrity_verifier",
  "local_audit_log",
  "recovery_mechanism",
  "resource_control",
  "sync_interface",
  "trust_state",
  "isolation_protocol",
] as const;

export function buildIhdrContract() {
  return {
    schema: "tamv.isabella.ihdr.contract.v1",
    status: "specified" as IhdrStatus,
    version: "IHDR-Ω-4.0-spec",
    date: "2026-12-22",
    note: "Arquitectura de referencia propuesta. No certifica implementación, consenso bizantino global ni supervivencia demostrada. La autoridad permanece en CROWN; evidencia en BookPI/MSR; ejecución coordinada por HyperCore/HAAL.",
    coreProperty: {
      name: "SSAC (Single-Survivor Autonomous Continuity)",
      definition: "Un runtime íntegro debe conservar continuidad local mínima autorizada cuando los otros 13 estén desconectados/fallando/no confiables.",
      limits: [
        "No implica conservación total de capacidades/datos/autoridad de los 14.",
        "En compromiso masivo: autonomía local limitada, no decisiones globales nuevas en nombre de TAMV.",
        "Requiere autorización previa vigente (SCL), políticas verificadas y recursos locales.",
      ],
    },
    authority: {
      crown: "authorizes",
      veritas: "verifies",
      bookpi_msr: "records evidence",
      hypercore: "coordinates execution (no authority)",
      haal: "allocates physical resources/backends",
    },
    states: ["CONNECTED","DEGRADED","ISLAND","QUARANTINED","RECOVERY_PENDING"],
    federations: IHDR_FEDERATIONS,
    runtimes: { total: 14, model: "7 federations x 2 runtimes (A cognitive megamodal, B sovereign continuity)" },
    isrk: { name: "Isabella Sovereign Runtime Kernel", commonByContract: true, capabilities: ISRK_MINIMUM_CAPABILITIES },
    scl: {
      name: "Sovereign Capability Lease",
      fields: ["identity","federation","capabilities","prohibitions","policyVersion","resourceLimits","dataScope","validity","offlineConditions"],
      rule: "No ampliar permisos por pérdida de contacto; al expirar, degradar según política.",
    },
    executionOrder: ["authn","tenant_scopes","crown","consent","risk","hypercore_mode","authorized_cache","retrieval","execution_cpu_gpu","veritas","final_authz","bookpi_msr_receipt","delivery"],
    isolationLevels: ["L1_process","L2_container_resource_policy","L3_vm_or_independent_host","L4_admin_credentials_storage_domain"],
    plans: {
      A: "normal (14 available)",
      B: "partial failure (authorized reassignment)",
      C: "compromise/partition (isolation + island mode)",
      D: "single intact runtime (minimal autonomous survival)",
    },
    acceptanceRequired: ["independence","isolation","governance_deny","survival_13_down","integrity","memory_scope","real_inference_when_available","recovery_reintegration","auditable_persistence","authorized_federation_sync"],
    implementationReality: {
      implementedNow: ["HAAL control-plane local (partial)", "CROWN policy gates (partial)", "BookPI/MSR hash-chain/journals (partial)", "Isabella mission/cognitive APIs (partial)", "observability native (partial)"],
      notImplemented: ["14 independent runtime deployments", "SCL issuance/expiry enforcement", "SSAC 1/14 test evidence", "L3/L4 isolation proof", "distributed consensus/federation runtime", "real multimodal/GPU inference routing"],
    }
  };
}
