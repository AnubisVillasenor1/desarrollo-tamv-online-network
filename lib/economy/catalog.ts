/**
 * TAMV Sovereign Economy: catálogo canónico, reparto y economía unitaria.
 *
 * Las 40 líneas son propuestas comerciales (`status: "proposed"`), no ventas
 * realizadas ni precios fijados. Todos los importes se manejan en unidades
 * menores enteras (BigInt) para evitar errores de coma flotante.
 */

export type RevenueModel =
  | "subscription"
  | "usage"
  | "license"
  | "service"
  | "membership"
  | "sponsorship"
  | "donation"
  | "partnership"
  | "marketplace"
  | "investment"
  | "grant";

export interface RevenueLine {
  readonly id: string;
  readonly model: RevenueModel;
  readonly status: "proposed";
}

export type SplitModel = Extract<RevenueModel, "subscription" | "usage" | "license" | "service" | "membership" | "sponsorship" | "partnership" | "marketplace">;

export interface RevenueSplit {
  readonly tamv: bigint;
  readonly creator: bigint;
}

export interface EconomicLineInput {
  readonly units: number;
  readonly priceMinor: bigint;
  readonly unitCostMinor: bigint;
  readonly paymentFeeMinor: bigint;
  readonly model: RevenueModel;
}

export interface EconomicScenarioInput {
  readonly fixedMinor: bigint;
  readonly lines: readonly EconomicLineInput[];
}

export interface EconomicResult {
  readonly gross: bigint;
  readonly cost: bigint;
  readonly fees: bigint;
  readonly fixed: bigint;
  readonly contribution: bigint;
  readonly operating: bigint;
}

export type EconomyErrorCode =
  | "INVALID_AMOUNT"
  | "INVALID_FIXED"
  | "INVALID_LINE"
  | "INVALID_MODEL"
  | "SEPARATE_ACCOUNTING";

export class EconomyError extends Error {
  readonly code: EconomyErrorCode;

  constructor(code: EconomyErrorCode, message?: string) {
    super(message ?? code);
    this.name = "EconomyError";
    this.code = code;
  }
}

const CATALOG_DEFINITION: ReadonlyArray<readonly [string, RevenueModel]> = [
  ["isabella.personal", "subscription"],
  ["isabella.pro", "subscription"],
  ["isabella.research", "subscription"],
  ["isabella.developer", "subscription"],
  ["isabella.enterprise", "license"],
  ["latamv.basic", "subscription"],
  ["latamv.pro", "subscription"],
  ["latamv.enterprise", "license"],
  ["crown.policy", "usage"],
  ["bookpi.events", "usage"],
  ["toip.documents", "usage"],
  ["msr.verify", "usage"],
  ["nvida.identity", "usage"],
  ["skillgateway.calls", "usage"],
  ["api.gateway", "usage"],
  ["agents.runtime", "usage"],
  ["hypercore.compute", "usage"],
  ["federation.license", "license"],
  ["observability.saas", "subscription"],
  ["research.intelligence", "subscription"],
  ["rdm.business", "subscription"],
  ["creator.intelligence", "subscription"],
  ["storage.encrypted", "usage"],
  ["backup.recovery", "subscription"],
  ["compliance.reports", "service"],
  ["integration.consulting", "service"],
  ["training", "service"],
  ["institutional.membership", "membership"],
  ["sponsorship", "sponsorship"],
  ["donation.once", "donation"],
  ["donation.recurring", "donation"],
  ["founders.circle", "membership"],
  ["ambassadors.partnership", "partnership"],
  ["marketplace.skills", "marketplace"],
  ["marketplace.tools", "marketplace"],
  ["marketplace.assets", "marketplace"],
  ["project.investment", "investment"],
  ["research.grants", "grant"],
  ["api.native", "usage"],
  ["tools.native", "usage"],
];

export const REVENUE_CATALOG: readonly RevenueLine[] = Object.freeze(
  CATALOG_DEFINITION.map(([id, model]) => Object.freeze({ id, model, status: "proposed" as const })),
);

export const CATALOG: readonly RevenueLine[] = REVENUE_CATALOG;

export const REVENUE_MODELS: ReadonlySet<RevenueModel> = new Set(
  CATALOG_DEFINITION.map(([, model]) => model),
);

export const SEPARATE_ACCOUNTING_MODELS: ReadonlySet<RevenueModel> = new Set<RevenueModel>([
  "investment",
  "grant",
  "donation",
]);

const LINE_BY_ID = new Map<string, RevenueLine>(REVENUE_CATALOG.map((line) => [line.id, line]));
const LINE_ID_PATTERN = /^[a-z][a-z0-9_.-]{1,62}$/u;

export function isKnownRevenueModel(value: unknown): value is RevenueModel {
  return typeof value === "string" && REVENUE_MODELS.has(value as RevenueModel);
}

export function isSeparateAccountingModel(model: RevenueModel): boolean {
  return SEPARATE_ACCOUNTING_MODELS.has(model);
}

export function getRevenueLine(lineId: unknown): RevenueLine | null {
  if (typeof lineId !== "string" || !LINE_ID_PATTERN.test(lineId)) return null;
  return LINE_BY_ID.get(lineId) ?? null;
}

export function requireRevenueLine(lineId: unknown): RevenueLine {
  const line = getRevenueLine(lineId);
  if (!line) throw new EconomyError("INVALID_LINE", `Unknown economy line: ${String(lineId).slice(0, 80)}`);
  return line;
}

function assertValidModel(model: unknown): asserts model is RevenueModel {
  if (!isKnownRevenueModel(model)) {
    throw new EconomyError("INVALID_MODEL", "Unknown revenue model.");
  }
}

function assertNonNegativeBigInt(value: unknown, code: EconomyErrorCode): asserts value is bigint {
  if (typeof value !== "bigint" || value < 0n) {
    throw new EconomyError(code);
  }
}

/**
 * Reparto operativo: marketplace 25 % TAMV / 75 % creador; resto 100 % TAMV.
 * Donaciones, subvenciones e inversión se rechazan aquí porque exigen
 * contabilidad separada (no son ingreso operativo).
 */
export function splitRevenue(amount: bigint, model: RevenueModel): RevenueSplit {
  assertNonNegativeBigInt(amount, "INVALID_AMOUNT");
  assertValidModel(model);
  if (isSeparateAccountingModel(model)) {
    throw new EconomyError("SEPARATE_ACCOUNTING");
  }
  if (model === "marketplace") {
    const fee = amount / 4n;
    return { tamv: fee, creator: amount - fee };
  }
  return { tamv: amount, creator: 0n };
}

export interface ClassifiedRevenue extends RevenueSplit {
  readonly restricted: bigint;
  readonly total: bigint;
}

export function classifyRevenue(amount: bigint, model: RevenueModel): ClassifiedRevenue {
  assertNonNegativeBigInt(amount, "INVALID_AMOUNT");
  assertValidModel(model);
  if (isSeparateAccountingModel(model)) {
    return { total: amount, tamv: 0n, creator: 0n, restricted: amount };
  }
  const split = splitRevenue(amount, model);
  return { total: amount, tamv: split.tamv, creator: split.creator, restricted: 0n };
}

export function calculateEconomics({ fixedMinor, lines }: EconomicScenarioInput): EconomicResult {
  assertNonNegativeBigInt(fixedMinor, "INVALID_FIXED");
  if (!Array.isArray(lines)) throw new EconomyError("INVALID_LINE");
  let gross = 0n;
  let cost = 0n;
  let fees = 0n;
  for (const line of lines) {
    if (
      !line ||
      typeof line !== "object" ||
      !Number.isSafeInteger(line.units) ||
      line.units < 0 ||
      typeof line.priceMinor !== "bigint" ||
      line.priceMinor < 0n ||
      typeof line.unitCostMinor !== "bigint" ||
      line.unitCostMinor < 0n ||
      typeof line.paymentFeeMinor !== "bigint" ||
      line.paymentFeeMinor < 0n ||
      !isKnownRevenueModel(line.model)
    ) {
      throw new EconomyError("INVALID_LINE");
    }
    const units = BigInt(line.units);
    const amount = units * line.priceMinor;
    const split = splitRevenue(amount, line.model);
    gross += split.tamv;
    cost += units * line.unitCostMinor;
    fees += units * line.paymentFeeMinor;
  }
  const contribution = gross - cost - fees;
  return {
    gross,
    cost,
    fees,
    fixed: fixedMinor,
    contribution,
    operating: contribution - fixedMinor,
  };
}

export const ECONOMY_SCHEMA = "tamv.economy.v1" as const;
