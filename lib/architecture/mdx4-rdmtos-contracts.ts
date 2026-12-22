/**
 * Minimal executable contracts for MD-X4 and RDM-TOS.
 * Status: SPECIFIED_CONTRACT (not a deployed runtime).
 * Purpose: make declared responsibilities testable and prevent silent drift.
 */

export type ContractStatus = "specified" | "implemented" | "verified";

export interface CapabilityContract {
  id: string;
  module: "MD-X4" | "RDM-TOS";
  name: string;
  status: ContractStatus;
  evidence: string[]; // file paths / test names / run ids (may be empty)
}

export interface ModuleContract {
  module: "MD-X4" | "RDM-TOS";
  version: "v0.1";
  status: ContractStatus;
  capabilities: CapabilityContract[];
}

function cap(
  module: "MD-X4" | "RDM-TOS",
  id: string,
  name: string,
  status: ContractStatus,
  evidence: string[] = [],
): CapabilityContract {
  return { id, module, name, status, evidence };
}

export const MDX4_CONTRACT: ModuleContract = {
  module: "MD-X4",
  version: "v0.1",
  status: "specified",
  capabilities: [
    cap("MD-X4", "mdx4.contracts.versioned", "Versionar/validar contratos de datos e interfaces", "implemented", ["public/openapi.yaml", "tests/public-api-openapi.test.mjs"]),
    cap("MD-X4", "mdx4.rate_limit.shared", "Control de saturación/rate-limit compartido", "implemented", ["lib/rate-limit/server.ts", "tests/rate-limit-middleware.test.mjs"]),
    cap("MD-X4", "mdx4.http.boundary", "Validación de frontera HTTP/origen", "implemented", ["lib/http.ts"]),
    cap("MD-X4", "mdx4.migrations.controlled", "Migraciones versionadas y contrato de secuencia", "implemented", ["scripts/db-migration-contract.mjs", "scripts/audit-repository-gaps.mjs"]),
    cap("MD-X4", "mdx4.federation.runtime", "Federación multi-nodo con aislamiento de fallos", "specified", []),
    cap("MD-X4", "mdx4.sovereignty.egress_policy", "Política de soberanía antes de transmitir datos", "specified", []),
  ],
};

export const RDM_TOS_CONTRACT: ModuleContract = {
  module: "RDM-TOS",
  version: "v0.1",
  status: "specified",
  capabilities: [
    cap("RDM-TOS", "rdmtos.memory.operational", "Memoria operativa/casos y registros", "implemented", ["lib/operations/memory.ts"]),
    cap("RDM-TOS", "rdmtos.community.moderation", "Flujos comunitarios con moderación/reportes", "implemented", ["app/api/forum/reports/route.ts", "app/api/forum/moderation/route.ts"]),
    cap("RDM-TOS", "rdmtos.consent.controls", "Controles de consentimiento/gobernanza", "implemented", ["app/api/governance/consent/preview/route.ts"]),
    cap("RDM-TOS", "rdmtos.archive.public_index", "Índice público documental de solo lectura", "implemented", ["app/api/public/document-archive/route.ts"]),
    cap("RDM-TOS", "rdmtos.retention.enforced", "Retención/borrado ejecutable por clase de dato", "specified", []),
    cap("RDM-TOS", "rdmtos.territorial.alerts", "Alertas/eventos territoriales con evidencia operativa", "specified", []),
  ],
};

export function validateModuleContract(contract: ModuleContract): { ok: true } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!contract.module || !["MD-X4", "RDM-TOS"].includes(contract.module)) errors.push("INVALID_MODULE");
  if (contract.version !== "v0.1") errors.push("INVALID_VERSION");
  if (!Array.isArray(contract.capabilities) || contract.capabilities.length === 0) errors.push("EMPTY_CAPABILITIES");
  const seen = new Set<string>();
  for (const c of contract.capabilities) {
    if (c.module !== contract.module) errors.push(`MODULE_MISMATCH:${c.id}`);
    if (!c.id.startsWith(contract.module === "MD-X4" ? "mdx4." : "rdmtos.")) errors.push(`BAD_ID:${c.id}`);
    if (!c.name.trim()) errors.push(`EMPTY_NAME:${c.id}`);
    if (!["specified", "implemented", "verified"].includes(c.status)) errors.push(`BAD_STATUS:${c.id}`);
    if (seen.has(c.id)) errors.push(`DUPLICATE:${c.id}`);
    seen.add(c.id);
    if (c.status !== "specified" && c.evidence.length === 0) errors.push(`MISSING_EVIDENCE:${c.id}`);
    for (const ev of c.evidence) {
      if (typeof ev !== "string" || !ev.trim()) errors.push(`BAD_EVIDENCE:${c.id}`);
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

export function contractSummary(contract: ModuleContract) {
  const total = contract.capabilities.length;
  const implemented = contract.capabilities.filter((c) => c.status === "implemented").length;
  const verified = contract.capabilities.filter((c) => c.status === "verified").length;
  const specified = contract.capabilities.filter((c) => c.status === "specified").length;
  return { module: contract.module, version: contract.version, total, implemented, verified, specified };
}
