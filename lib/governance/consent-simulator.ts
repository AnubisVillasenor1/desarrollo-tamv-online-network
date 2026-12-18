import { createHash } from "node:crypto";

export const CONSENT_SIMULATOR_VERSION = "tamv-consent-simulator/v1" as const;

export type ConsentImpact = "low" | "moderate" | "high" | "critical";
export interface ConsentPreviewInput {
  actionId: string;
  actionLabel: string;
  purpose: string;
  dataCategories: string[];
  recipients: string[];
  permissions: string[];
  retention: string;
  revocation: string;
  impact: ConsentImpact;
  reversible: boolean;
  humanApprovalRequired: boolean;
}
export interface ConsentPreview {
  schema: typeof CONSENT_SIMULATOR_VERSION;
  actionId: string;
  actionLabel: string;
  impact: ConsentImpact;
  ready: boolean;
  blockers: string[];
  explanation: {
    purpose: string;
    data: string[];
    recipients: string[];
    permissions: string[];
    retention: string;
    revocation: string;
    reversibility: string;
    humanApproval: string;
  };
  policyDigest: string;
  disclaimer: string;
}

const clean = (value: unknown, max: number): string | null =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max
    ? value.trim()
    : null;

const cleanList = (value: unknown, maxItems = 20): string[] | null => {
  if (!Array.isArray(value) || value.length === 0 || value.length > maxItems) return null;
  const items: string[] = [];
  for (const item of value) {
    const parsed = clean(item, 180);
    if (!parsed) return null;
    items.push(parsed);
  }
  return [...new Set(items)];
};

export function buildConsentPreview(raw: unknown): ConsentPreview {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("consent preview must be an object");
  const input = raw as Record<string, unknown>;
  const allowed = new Set(["actionId", "actionLabel", "purpose", "dataCategories", "recipients", "permissions", "retention", "revocation", "impact", "reversible", "humanApprovalRequired"]);
  if (Object.keys(input).some((key) => !allowed.has(key))) throw new TypeError("unknown consent preview field");

  const actionId = clean(input.actionId, 100);
  const actionLabel = clean(input.actionLabel, 180);
  const purpose = clean(input.purpose, 500);
  const dataCategories = cleanList(input.dataCategories);
  const recipients = cleanList(input.recipients);
  const permissions = cleanList(input.permissions);
  const retention = clean(input.retention, 300);
  const revocation = clean(input.revocation, 300);
  const impact = input.impact;
  const reversible = input.reversible;
  const humanApprovalRequired = input.humanApprovalRequired;

  if (!actionId || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(actionId)) throw new TypeError("invalid actionId");
  if (!actionLabel || !purpose || !dataCategories || !recipients || !permissions || !retention || !revocation) {
    throw new TypeError("purpose, data, recipients, permissions, retention and revocation are required");
  }
  if (!["low", "moderate", "high", "critical"].includes(String(impact))) throw new TypeError("invalid impact");
  if (typeof reversible !== "boolean" || typeof humanApprovalRequired !== "boolean") throw new TypeError("explicit reversibility and humanApprovalRequired booleans are required");

  const blockers: string[] = [];
  if (recipients.some((item) => /unknown|unspecified|tbd|por definir/i.test(item))) blockers.push("recipient_not_specific");
  if (retention.some((item) => /unknown|unspecified|tbd|por definir/i.test(item))) blockers.push("retention_not_specific");
  if (revocation.some((item) => /unknown|unspecified|tbd|por definir|cannot revoke|irrevocable/i.test(item))) blockers.push("revocation_not_sufficiently_defined");
  if (["high", "critical"].includes(String(impact)) && !humanApprovalRequired) blockers.push("high_impact_requires_human_approval");
  if (!reversible && !humanApprovalRequired) blockers.push("irreversible_action_requires_human_approval");

  const explanation = {
    purpose,
    data: dataCategories,
    recipients,
    permissions,
    retention,
    revocation,
    reversibility: reversible ? "La acción se declara reversible según la política proporcionada; debe verificarse en ejecución." : "La acción se declara no reversible.",
    humanApproval: humanApprovalRequired ? "Se requiere aprobación humana explícita antes de ejecutar." : "No se declara aprobación humana; esto no sustituye la política de autorización.",
  };
  const policyDigest = createHash("sha256").update(JSON.stringify({
    schema: CONSENT_SIMULATOR_VERSION, actionId, actionLabel, purpose,
    dataCategories, recipients, permissions, retention, revocation, impact, reversible, humanApprovalRequired,
  })).digest("hex");

  return {
    schema: CONSENT_SIMULATOR_VERSION, actionId, actionLabel, impact: impact as ConsentImpact,
    ready: blockers.length === 0, blockers, explanation, policyDigest,
    disclaimer: "Este es un resumen de comprensión, no una concesión de autoridad ni una prueba de consentimiento. El ejecutor debe volver a validar identidad, política, vigencia, alcance y revocación.",
  };
}
