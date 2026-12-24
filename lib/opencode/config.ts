/**
 * Configuración TAMV de OpenCode / Console: fail-closed por defecto.
 *
 * Decisiones pendientes de Edwin (nunca se inventan):
 * - Porcentaje de comisión TAMV: `TAMV_OPENCODE_COMMISSION_PERCENT`
 *   vacío = null = cobro bloqueado.
 * - Proveedor de pago para cobrar a usuarios TAMV.
 * - Clave Console de servicio (solo servidor, `OPENCODE_API_KEY`).
 * - Revisión jurídica/fiscal de reventa/comisión:
 *   `TAMV_OPENCODE_LEGAL_REVIEW_STATUS=approved` solo tras revisión real.
 */
export type Env = Readonly<Record<string, string | undefined>>;

export interface OpenCodeTamvConfig {
  /** Adaptador local (agentes gratuitos vía OpenCode) habilitado. */
  enabled: boolean;
  /** Puente Console (modelos de pago) habilitado. */
  consoleEnabled: boolean;
  consoleApiKeyPresent: boolean;
  serverUrl: string | null;
  serverPasswordPresent: boolean;
  /** Porcentaje de comisión TAMV; null = pendiente de Edwin. */
  commissionPercent: number | null;
  paymentProvider: string | null;
  legalReviewApproved: boolean;
  /** Tope mensual USD por usuario si no hay presupuesto en BD; null = sin tope env. */
  userMonthlyCapUsd: number | null;
  workspaceMonthlyCapUsd: number | null;
}

function flag(value: string | undefined): boolean {
  return value === "true" || value === "1";
}
function positiveNumber(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function readOpenCodeConfig(env: Env = process.env): OpenCodeTamvConfig {
  const commissionRaw = env.TAMV_OPENCODE_COMMISSION_PERCENT;
  let commissionPercent: number | null = null;
  if (commissionRaw !== undefined && commissionRaw.trim() !== "") {
    const n = Number(commissionRaw);
    // Un porcentaje inválido no se corrige en silencio: queda null (gated).
    commissionPercent = Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
  }
  const serverUrl = env.TAMV_OPENCODE_SERVER_URL?.trim() || null;
  return {
    enabled: flag(env.TAMV_OPENCODE_ENABLED),
    consoleEnabled: flag(env.TAMV_OPENCODE_CONSOLE_ENABLED),
    consoleApiKeyPresent: Boolean(env.OPENCODE_API_KEY?.trim()),
    serverUrl,
    serverPasswordPresent: Boolean(env.OPENCODE_PASSWORD?.trim()),
    commissionPercent,
    paymentProvider: env.TAMV_OPENCODE_PAYMENT_PROVIDER?.trim() || null,
    legalReviewApproved: env.TAMV_OPENCODE_LEGAL_REVIEW_STATUS?.trim() === "approved",
    userMonthlyCapUsd: positiveNumber(env.TAMV_OPENCODE_USER_MONTHLY_CAP_USD),
    workspaceMonthlyCapUsd: positiveNumber(env.TAMV_OPENCODE_WORKSPACE_MONTHLY_CAP_USD),
  };
}

export interface ChargingGate {
  /** Hoy siempre false: no hay checkout implementado en este módulo. */
  canCharge: false;
  commissionPercent: number | null;
  blockers: string[];
}

/**
 * Puerta de cobro del puente Console. Aunque Edwin fije porcentaje,
 * proveedor y clave y exista revisión legal, cobrar exige además un
 * checkout real (fuera de este módulo): `canCharge` permanece false y el
 * motivo se declara, no se simula un cobro.
 */
export function evaluateChargingGate(config: OpenCodeTamvConfig): ChargingGate {
  const blockers: string[] = [];
  if (config.commissionPercent === null) blockers.push("commission_percent_pending_edwin");
  if (!config.paymentProvider) blockers.push("payment_provider_pending");
  if (!config.consoleApiKeyPresent) blockers.push("console_api_key_missing");
  if (!config.legalReviewApproved) blockers.push("legal_fiscal_review_pending");
  if (!config.consoleEnabled) blockers.push("console_bridge_disabled");
  blockers.push("checkout_not_implemented");
  return { canCharge: false, commissionPercent: config.commissionPercent, blockers };
}

/** Comisión sobre coste Console; null mientras el porcentaje sea pendiente. */
export function commissionUsd(costUsd: number, config: OpenCodeTamvConfig): number | null {
  if (config.commissionPercent === null) return null;
  if (!Number.isFinite(costUsd) || costUsd < 0) return null;
  return Number(((costUsd * config.commissionPercent) / 100).toFixed(8));
}

/** Vista pública segura: jamás incluye valores de secretos. */
export function publicOpenCodeStatus(config: OpenCodeTamvConfig) {
  return {
    enabled: config.enabled,
    consoleEnabled: config.consoleEnabled,
    consoleApiKeyPresent: config.consoleApiKeyPresent,
    serverConfigured: Boolean(config.serverUrl && config.serverPasswordPresent),
    commissionPercent: config.commissionPercent,
    paymentProviderConfigured: Boolean(config.paymentProvider),
    legalReviewApproved: config.legalReviewApproved,
    charging: evaluateChargingGate(config),
  };
}
