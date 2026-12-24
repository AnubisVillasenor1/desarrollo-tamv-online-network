/**
 * Gobernanza Isabella por llamada OpenCode/Console.
 *
 * Reutiliza el árbitro CROWN existente (lib/governance/crown.ts). Nota de
 * gobernanza vigente: el sexto factor V=VALIDITY entró en código sin
 * aprobación expresa registrada de Edwin; aquí se reutiliza tal cual existe
 * y se declara pendiente, no se presenta como aprobado.
 *
 * Reglas duras (antes de CROWN, strictly-wins):
 * - Datos personales/confidenciales NUNCA a modelos gratuitos (los términos
 *   gratuitos son de tiempo limitado y varios retienen/mejoran con datos).
 * - Datos personales/confidenciales a modelos de pago solo con aprobación
 *   humana referenciada y reconocimiento de retención del proveedor.
 * - Privacidad desconocida: solo datos públicos/internos.
 * - Acción sensible (shell, edición, red, gasto) exige aprobación humana.
 */
import { canonicalDigest } from "../governance/canonical-json.ts";
import { evaluateCrown, type CrownVerdict } from "../governance/crown.ts";
import type { OpenCodeCatalog, OpenCodeModel } from "./catalog.ts";

export const OPENCODE_POLICY_VERSION = "TAMV-OPENCODE-POLICY-V1-2026-12-18";
export type DataClassification = "public" | "internal" | "confidential" | "personal";

export interface OpenCodeCallRequest {
  operationId: string;
  actorUserId: string;
  workspaceId: string;
  model: OpenCodeModel;
  catalog: OpenCodeCatalog;
  classification: DataClassification;
  /** shell/edit/network/spend u otra acción con efectos. */
  sensitiveAction?: boolean;
  humanApprovalRef?: string | null;
  retentionAcknowledged?: boolean;
  estimatedCostUsd: number | null;
  budgetChecked: boolean;
  evaluatedAt: string;
}

export interface OpenCodeGovernanceDecision {
  allowed: boolean;
  code: string;
  reason: string;
  warnings: string[];
  crown: CrownVerdict;
  evidence: {
    schema: "tamv.opencode.evidence.v1";
    policyVersion: typeof OPENCODE_POLICY_VERSION;
    operationId: string;
    actorUserId: string;
    workspaceId: string;
    modelId: string;
    free: boolean;
    dataUse: OpenCodeModel["dataUse"];
    classification: DataClassification;
    catalogSource: string;
    catalogFetchedAt: string;
    catalogStale: boolean;
    catalogDigest: string;
    estimatedCostUsd: number | null;
    crownVerdict: CrownVerdict["verdict"];
    crownDigest: string;
    evaluatedAt: string;
    /** Sin prompt ni respuesta: la evidencia no guarda contenido. */
    contentStored: false;
    digest: string;
  };
}

const SENSITIVE_DATA: ReadonlySet<DataClassification> = new Set(["confidential", "personal"]);

export function evaluateOpenCodeCall(req: OpenCodeCallRequest): OpenCodeGovernanceDecision {
  const warnings: string[] = [];
  let hardBlock: { code: string; reason: string } | null = null;

  if (req.model.free) {
    warnings.push("Modelo gratuito de tiempo limitado; términos y disponibilidad pueden cambiar.");
    if (req.model.dataUse === "retained_for_improvement") {
      warnings.push("El proveedor puede retener datos y usarlos para mejorar el modelo durante el periodo gratuito.");
    } else if (req.model.dataUse === "unknown") {
      warnings.push("Retención del modelo gratuito no declarada en la fuente oficial; tratar como no confiable.");
    } else if (req.model.dataUse !== "zero_retention_declared") {
      warnings.push(`Retención declarada del modelo gratuito: ${req.model.dataUse}.`);
    }
    if (SENSITIVE_DATA.has(req.classification)) {
      hardBlock = {
        code: "sensitive_data_to_free_model_blocked",
        reason: "Datos personales/confidenciales bloqueados a modelos gratuitos por defecto.",
      };
    }
  } else {
    if (req.model.dataUse !== "zero_retention_declared") {
      warnings.push(`Retención declarada del proveedor de pago: ${req.model.dataUse}.`);
    }
    if (SENSITIVE_DATA.has(req.classification)) {
      if (!req.humanApprovalRef) {
        hardBlock = {
          code: "human_approval_required",
          reason: "Datos personales/confidenciales a un modelo externo requieren aprobación humana referenciada.",
        };
      } else if (!req.retentionAcknowledged) {
        hardBlock = {
          code: "retention_acknowledgement_required",
          reason: "Falta reconocimiento explícito de la retención declarada del proveedor.",
        };
      }
    }
  }
  if (!hardBlock && req.model.dataUse === "unknown" && SENSITIVE_DATA.has(req.classification)) {
    hardBlock = {
      code: "unknown_data_use_blocked",
      reason: "Privacidad desconocida: no se envían datos sensibles.",
    };
  }
  if (req.catalog.stale) warnings.push("Catálogo servido desde caché vencida (fuente oficial no respondió).");

  const needsHuman = Boolean(req.sensitiveAction) && !req.humanApprovalRef;
  const expiresAt = new Date(Date.parse(req.evaluatedAt) + 5 * 60_000).toISOString();
  const crown = evaluateCrown({
    operation_id: req.operationId,
    operation_type: "opencode.model_call",
    decision_class: req.sensitiveAction || SENSITIVE_DATA.has(req.classification) ? "D2" : "D1",
    evaluated_at: req.evaluatedAt,
    expires_at: expiresAt,
    requires_human_approval: needsHuman || Boolean(hardBlock),
    factors: {
      identity: { present: Boolean(req.actorUserId), evidence_ref: `session:${req.actorUserId}` },
      authority: { present: Boolean(req.workspaceId), evidence_ref: `workspace:${req.workspaceId}` },
      policy: { present: !hardBlock, evidence_ref: OPENCODE_POLICY_VERSION },
      evidence: { present: true, evidence_ref: req.catalog.digest },
      safety: {
        present: !hardBlock && req.budgetChecked,
        evidence_ref: req.budgetChecked ? "budget:checked" : undefined,
      },
      validity: { present: !req.catalog.stale, evidence_ref: `catalog:${req.catalog.fetchedAt}` },
    },
  });

  // D2 escala en CROWN aunque haya aprobación; la aprobación referenciada
  // es la que satisface la escalación. Sin ella, ESCALATE = no ejecutar.
  const crownAllows = crown.verdict === "ALLOW"
    || (crown.verdict === "ESCALATE" && Boolean(req.humanApprovalRef) && !hardBlock);
  const allowed = !hardBlock && crownAllows && req.budgetChecked;
  const code = hardBlock?.code
    ?? (!req.budgetChecked ? "budget_not_checked"
      : crownAllows ? "allowed" : `crown_${crown.verdict.toLowerCase()}`);
  const reason = hardBlock?.reason
    ?? (!req.budgetChecked ? "Presupuesto no verificado: fail-closed."
      : crownAllows ? "Gobernanza Isabella/CROWN permite la llamada." : crown.reason);

  const evidenceBody = {
    schema: "tamv.opencode.evidence.v1" as const,
    policyVersion: OPENCODE_POLICY_VERSION as typeof OPENCODE_POLICY_VERSION,
    operationId: req.operationId,
    actorUserId: req.actorUserId,
    workspaceId: req.workspaceId,
    modelId: req.model.id,
    free: req.model.free,
    dataUse: req.model.dataUse,
    classification: req.classification,
    catalogSource: req.catalog.source,
    catalogFetchedAt: req.catalog.fetchedAt,
    catalogStale: req.catalog.stale,
    catalogDigest: req.catalog.digest,
    estimatedCostUsd: req.estimatedCostUsd,
    crownVerdict: crown.verdict,
    crownDigest: crown.verdict_digest,
    evaluatedAt: req.evaluatedAt,
    contentStored: false as const,
  };
  return {
    allowed, code, reason, warnings, crown,
    evidence: { ...evidenceBody, digest: canonicalDigest("TAMV-OPENCODE-EVIDENCE-V1", evidenceBody) },
  };
}

/** Allowlist de herramientas/rutas del adaptador local (defensa en profundidad). */
export const OPENCODE_TOOL_ALLOWLIST = ["read", "glob", "grep", "question"] as const;
export const OPENCODE_TOOL_ASK = ["edit", "shell"] as const;
const DENIED_PATH = /(^|\/)(\.env($|\.)|secrets\/)|\.(pem|key)$/iu;

export function isPathAllowedForOpenCode(path: string): boolean {
  if (!path || path.includes("\0")) return false;
  const normalized = path.replaceAll("\\", "/");
  if (normalized.startsWith("/") || normalized.split("/").includes("..")) return false;
  return !DENIED_PATH.test(normalized);
}
