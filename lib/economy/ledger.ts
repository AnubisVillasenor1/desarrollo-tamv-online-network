import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, gte, lt } from "drizzle-orm";

import { db, pool } from "@/lib/db";
import { economyFixedCosts, economyLedgerEntries } from "@/lib/db/schema/economy";
import { getBookpiEvidenceRegistry } from "@/lib/isabella/cognitive/bookpi-runtime";
import { metric } from "@/lib/observability/metrics";
import {
  classifyRevenue,
  ECONOMY_SCHEMA,
  getRevenueLine,
  REVENUE_CATALOG,
  requireRevenueLine,
} from "./catalog.ts";

export const ECONOMY_SOURCES = ["stripe", "bookpi", "crown", "manual", "api"] as const;
export type EconomySource = (typeof ECONOMY_SOURCES)[number];

export const ECONOMY_STATUSES = ["recorded", "reconciled", "refunded", "void"] as const;
export type EconomyStatus = (typeof ECONOMY_STATUSES)[number];

export interface RevenueEntryInput {
  source: EconomySource;
  externalId: string;
  lineId: string;
  units: number;
  priceMinor: bigint;
  unitCostMinor?: bigint;
  paymentFeeMinor?: bigint;
  currency?: string;
  occurredAt?: Date;
  metadata?: Record<string, unknown>;
  status?: EconomyStatus;
}

export interface PreparedRevenueEntry {
  row: typeof economyLedgerEntries.$inferInsert;
  entry: PublicLedgerEntry;
}

export interface PublicLedgerEntry {
  id: string;
  source: EconomySource;
  externalId: string;
  lineId: string;
  model: string;
  units: number;
  unitPriceMinor: string;
  totalMinor: string;
  tamvMinor: string;
  creatorMinor: string;
  restrictedMinor: string;
  costMinor: string;
  paymentFeeMinor: string;
  currency: string;
  status: EconomyStatus;
  occurredAt: string;
  bookpiEvidenceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export class EconomyLedgerError extends Error {
  readonly code: string;

  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = "EconomyLedgerError";
    this.code = code;
  }
}

const EXTERNAL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/u;
const CURRENCY_PATTERN = /^[A-Z]{3}$/u;
const MONTH_PATTERN = /^\d{4}-(?:0[1-9]|1[0-2])$/u;
const METADATA_KEY_PATTERN = /^[a-z][a-z0-9_]{0,31}$/u;
const FORBIDDEN_METADATA_KEY = /(secret|token|password|passwd|key|email|authorization|cookie|session)/iu;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gu;

export function sanitizeEconomyMetadata(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const output: Record<string, unknown> = {};
  let count = 0;
  for (const [rawKey, rawValue] of Object.entries(input as Record<string, unknown>)) {
    if (count >= 12) break;
    const key = rawKey.trim().toLowerCase();
    if (!METADATA_KEY_PATTERN.test(key) || FORBIDDEN_METADATA_KEY.test(key)) continue;
    if (typeof rawValue === "string") {
      const clean = rawValue.replace(EMAIL_PATTERN, "[REDACTED]").replace(/[\u0000-\u001f\u007f]/gu, " ").trim().slice(0, 120);
      if (clean) {
        output[key] = clean;
        count += 1;
      }
    } else if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
      output[key] = rawValue;
      count += 1;
    } else if (typeof rawValue === "boolean") {
      output[key] = rawValue;
      count += 1;
    }
  }
  return output;
}

function assertSafeInteger(value: unknown, code: string, min: number, max: number): asserts value is number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new EconomyLedgerError(code);
  }
}

function assertMinorUnits(value: unknown, code: string): asserts value is bigint {
  if (typeof value !== "bigint" || value < 0n || value > 999_999_999_999_999_999_999_999n) {
    throw new EconomyLedgerError(code);
  }
}

function normalizeCurrency(value: unknown): string {
  const currency = typeof value === "string" ? value.trim().toUpperCase() : "USD";
  if (!CURRENCY_PATTERN.test(currency)) throw new EconomyLedgerError("INVALID_CURRENCY");
  return currency;
}

function normalizeOccurredAt(value: unknown): Date {
  const date = value === undefined ? new Date() : value;
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw new EconomyLedgerError("INVALID_OCCURRED_AT");
  const year = date.getUTCFullYear();
  if (year < 2000 || year > 2100) throw new EconomyLedgerError("INVALID_OCCURRED_AT");
  return date;
}

function normalizeStatus(value: unknown): EconomyStatus {
  if (value === undefined) return "recorded";
  if (typeof value !== "string" || !(ECONOMY_STATUSES as readonly string[]).includes(value)) {
    throw new EconomyLedgerError("INVALID_STATUS");
  }
  return value as EconomyStatus;
}

export function prepareRevenueEntry(input: RevenueEntryInput): PreparedRevenueEntry {
  if (!input || typeof input !== "object") throw new EconomyLedgerError("INVALID_INPUT");
  if (!(ECONOMY_SOURCES as readonly string[]).includes(input.source)) throw new EconomyLedgerError("INVALID_SOURCE");
  const externalId = typeof input.externalId === "string" ? input.externalId.trim() : "";
  if (!EXTERNAL_ID_PATTERN.test(externalId)) throw new EconomyLedgerError("INVALID_EXTERNAL_ID");
  const line = requireRevenueLine(input.lineId);
  assertSafeInteger(input.units, "INVALID_UNITS", 1, 1_000_000_000);
  assertMinorUnits(input.priceMinor, "INVALID_PRICE");
  const unitCostMinor = input.unitCostMinor ?? 0n;
  const paymentFeeMinor = input.paymentFeeMinor ?? 0n;
  assertMinorUnits(unitCostMinor, "INVALID_COST");
  assertMinorUnits(paymentFeeMinor, "INVALID_FEE");
  const currency = normalizeCurrency(input.currency);
  const occurredAt = normalizeOccurredAt(input.occurredAt);
  const status = normalizeStatus(input.status);
  const metadata = sanitizeEconomyMetadata(input.metadata);

  const units = BigInt(input.units);
  const totalMinor = units * input.priceMinor;
  const costMinor = units * unitCostMinor;
  const feeMinor = units * paymentFeeMinor;
  assertMinorUnits(totalMinor, "AMOUNT_OVERFLOW");
  assertMinorUnits(costMinor, "AMOUNT_OVERFLOW");
  assertMinorUnits(feeMinor, "AMOUNT_OVERFLOW");
  const classified = classifyRevenue(totalMinor, line.model);

  const id = randomUUID();
  const row: typeof economyLedgerEntries.$inferInsert = {
    id,
    source: input.source,
    externalId,
    lineId: line.id,
    model: line.model,
    units: input.units,
    unitPriceMinor: input.priceMinor.toString(),
    totalMinor: classified.total.toString(),
    tamvMinor: classified.tamv.toString(),
    creatorMinor: classified.creator.toString(),
    restrictedMinor: classified.restricted.toString(),
    costMinor: costMinor.toString(),
    paymentFeeMinor: feeMinor.toString(),
    currency,
    status,
    occurredAt,
    metadata,
  };
  return {
    row,
    entry: {
      id,
      source: input.source,
      externalId,
      lineId: line.id,
      model: line.model,
      units: input.units,
      unitPriceMinor: input.priceMinor.toString(),
      totalMinor: classified.total.toString(),
      tamvMinor: classified.tamv.toString(),
      creatorMinor: classified.creator.toString(),
      restrictedMinor: classified.restricted.toString(),
      costMinor: costMinor.toString(),
      paymentFeeMinor: feeMinor.toString(),
      currency,
      status,
      occurredAt: occurredAt.toISOString(),
      bookpiEvidenceId: null,
      metadata,
      createdAt: new Date().toISOString(),
    },
  };
}

function mapLedgerRow(row: Record<string, unknown>): PublicLedgerEntry {
  const occurredAt = row.occurredAt instanceof Date ? row.occurredAt.toISOString() : String(row.occurredAt ?? "");
  const createdAt = row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt ?? "");
  return {
    id: String(row.id),
    source: String(row.source) as EconomySource,
    externalId: String(row.externalId),
    lineId: String(row.lineId),
    model: String(row.model),
    units: Number(row.units),
    unitPriceMinor: String(row.unitPriceMinor),
    totalMinor: String(row.totalMinor),
    tamvMinor: String(row.tamvMinor),
    creatorMinor: String(row.creatorMinor),
    restrictedMinor: String(row.restrictedMinor),
    costMinor: String(row.costMinor),
    paymentFeeMinor: String(row.paymentFeeMinor),
    currency: String(row.currency),
    status: String(row.status) as EconomyStatus,
    occurredAt,
    bookpiEvidenceId: row.bookpiEvidenceId == null ? null : String(row.bookpiEvidenceId),
    metadata: row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? (row.metadata as Record<string, unknown>) : {},
    createdAt,
  };
}

export interface BookpiAnchorResult {
  anchored: boolean;
  evidenceId?: string;
  reason?: string;
}

/**
 * Ancla la entrada del libro a BookPI (append-only, SHA-256). Es idempotente:
 * el id de evidencia deriva del id de la entrada y el registro BookPI rechaza
 * conflictos de digest. Un fallo de BookPI no revierte el asiento contable.
 */
export async function anchorLedgerEntryToBookpi(entry: PublicLedgerEntry): Promise<BookpiAnchorResult> {
  try {
    const registry = await getBookpiEvidenceRegistry();
    if (!registry) return { anchored: false, reason: "NOT_CONFIGURED" };
    const occurredAt = entry.occurredAt;
    const evidenceId = `economy-ledger:${entry.id}`;
    const content = {
      ledgerEntryId: entry.id,
      source: entry.source,
      externalId: entry.externalId,
      lineId: entry.lineId,
      model: entry.model,
      units: entry.units,
      unitPriceMinor: String(entry.unitPriceMinor),
      totalMinor: String(entry.totalMinor),
      tamvMinor: String(entry.tamvMinor),
      creatorMinor: String(entry.creatorMinor),
      restrictedMinor: String(entry.restrictedMinor),
      currency: entry.currency,
      occurredAt,
    };
    const contentSha256 = createHash("sha256").update(JSON.stringify(content)).digest("hex");
    const registered = await registry.register({
      id: evidenceId,
      kind: "other",
      source: "tamv-sovereign-economy/ledger",
      title: `TAMV economy ledger entry ${entry.id} (${entry.lineId})`,
      contentSha256,
      createdAt: occurredAt,
      metadata: {
        ledgerEntryId: entry.id,
        lineId: entry.lineId,
        model: entry.model,
        currency: entry.currency,
      },
    });
    if (!registered.ok) return { anchored: false, reason: registered.code };
    await db
      .update(economyLedgerEntries)
      .set({ bookpiEvidenceId: evidenceId })
      .where(eq(economyLedgerEntries.id, entry.id));
    return { anchored: true, evidenceId };
  } catch {
    return { anchored: false, reason: "BOOKPI_UNAVAILABLE" };
  }
}

export interface RecordRevenueResult {
  recorded: boolean;
  duplicate: boolean;
  entry: PublicLedgerEntry;
  bookpi: BookpiAnchorResult;
}

export async function recordRevenueEvent(input: RevenueEntryInput): Promise<RecordRevenueResult> {
  const prepared = prepareRevenueEntry(input);
  const inserted = await db
    .insert(economyLedgerEntries)
    .values(prepared.row)
    .onConflictDoNothing({ target: [economyLedgerEntries.source, economyLedgerEntries.externalId] })
    .returning({ id: economyLedgerEntries.id });

  if (inserted.length === 0) {
    const [existing] = await db
      .select()
      .from(economyLedgerEntries)
      .where(and(eq(economyLedgerEntries.source, input.source), eq(economyLedgerEntries.externalId, input.externalId)))
      .limit(1);
    const entry = existing ? mapLedgerRow(existing as Record<string, unknown>) : prepared.entry;
    metric("tamv.economy.ledger_entries", 1, { product: entry.lineId, outcome: "duplicate", route: entry.source });
    return { recorded: false, duplicate: true, entry, bookpi: { anchored: Boolean(entry.bookpiEvidenceId), ...(entry.bookpiEvidenceId ? { evidenceId: entry.bookpiEvidenceId } : { reason: "DUPLICATE" }) } };
  }

  const bookpi = await anchorLedgerEntryToBookpi(prepared.entry);
  metric("tamv.economy.ledger_entries", 1, { product: prepared.entry.lineId, outcome: "recorded", route: prepared.entry.source });
  return {
    recorded: true,
    duplicate: false,
    entry: { ...prepared.entry, bookpiEvidenceId: bookpi.anchored ? bookpi.evidenceId ?? null : null },
    bookpi,
  };
}

export interface FixedCostInput {
  periodMonth: string;
  lineId?: string | null;
  description: string;
  amountMinor: bigint;
  currency?: string;
  createdBy?: string | null;
}

export interface PublicFixedCost {
  id: string;
  periodMonth: string;
  lineId: string | null;
  description: string;
  amountMinor: string;
  currency: string;
  createdAt: string;
}

export async function recordFixedCost(input: FixedCostInput): Promise<PublicFixedCost> {
  if (!input || typeof input !== "object") throw new EconomyLedgerError("INVALID_INPUT");
  if (typeof input.periodMonth !== "string" || !MONTH_PATTERN.test(input.periodMonth)) {
    throw new EconomyLedgerError("INVALID_PERIOD_MONTH");
  }
  let lineId: string | null = null;
  if (input.lineId != null && input.lineId !== "") {
    const line = getRevenueLine(input.lineId);
    if (!line) throw new EconomyLedgerError("INVALID_LINE");
    lineId = line.id;
  }
  const description = typeof input.description === "string"
    ? input.description.replace(/[\u0000-\u001f\u007f]/gu, " ").trim().slice(0, 200)
    : "";
  if (!description) throw new EconomyLedgerError("INVALID_DESCRIPTION");
  assertMinorUnits(input.amountMinor, "INVALID_AMOUNT");
  const currency = normalizeCurrency(input.currency);
  const id = randomUUID();
  const createdAt = new Date();
  await db.insert(economyFixedCosts).values({
    id,
    periodMonth: `${input.periodMonth}-01`,
    lineId,
    description,
    amountMinor: input.amountMinor.toString(),
    currency,
    createdBy: typeof input.createdBy === "string" ? input.createdBy.slice(0, 120) : null,
  });
  metric("tamv.economy.fixed_costs", 1, { product: "economy", outcome: "recorded", route: "admin" });
  return {
    id,
    periodMonth: input.periodMonth,
    lineId,
    description,
    amountMinor: input.amountMinor.toString(),
    currency,
    createdAt: createdAt.toISOString(),
  };
}

function toBigInt(value: unknown): bigint {
  const text = String(value ?? "0").trim();
  if (!/^-?\d+(?:\.0+)?$/u.test(text)) throw new EconomyLedgerError("INVALID_AGGREGATE");
  return BigInt(text.split(".")[0] ?? "0");
}

function monthBounds(month: string): { start: string; end: string; nextMonth: string } {
  if (!MONTH_PATTERN.test(month)) throw new EconomyLedgerError("INVALID_PERIOD_MONTH");
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const start = new Date(Date.UTC(year, monthNumber - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthNumber, 1, 0, 0, 0, 0));
  const nextMonth = `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, "0")}`;
  return { start: start.toISOString(), end: end.toISOString(), nextMonth };
}

export function resolveStripeEconomyLine(metadataLineId: unknown, planId: unknown): string {
  const explicit = getRevenueLine(metadataLineId);
  if (explicit) return explicit.id;
  const mapping: Record<string, string> = {
    individual: "institutional.membership",
    business: "institutional.membership",
    plus: "latamv.basic",
    creator: "creator.intelligence",
    creator_pro: "creator.intelligence",
    enterprise: "latamv.enterprise",
    enterprise_plus: "latamv.enterprise",
  };
  const key = typeof planId === "string" ? planId.trim().toLowerCase() : "";
  return mapping[key] ?? "institutional.membership";
}

export interface StripeRevenueHint {
  externalId: string;
  eventType: string;
  lineId: string;
  amountMinor: bigint;
  currency: string;
  occurredAt: Date;
  planId?: string | null;
}

export function buildStripeRevenueInput(hint: StripeRevenueHint): RevenueEntryInput | null {
  if (typeof hint.amountMinor !== "bigint" || hint.amountMinor <= 0n) return null;
  const line = getRevenueLine(hint.lineId);
  if (!line) return null;
  return {
    source: "stripe",
    externalId: hint.externalId,
    lineId: line.id,
    units: 1,
    priceMinor: hint.amountMinor,
    currency: hint.currency,
    occurredAt: hint.occurredAt,
    metadata: sanitizeEconomyMetadata({
      stripe_event_type: hint.eventType,
      plan_id: hint.planId ?? undefined,
    }),
  };
}

export async function getEconomySnapshot(options: { month?: string; currency?: string } = {}) {
  const now = new Date();
  const month = options.month ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const currency = normalizeCurrency(options.currency);
  const bounds = monthBounds(month);

  const [lineResult, fixedResult] = await Promise.all([
    pool.query(
      `SELECT line_id, model,
              COALESCE(SUM(units), 0)::text AS units,
              COALESCE(SUM(total_minor), 0)::text AS total_minor,
              COALESCE(SUM(tamv_minor), 0)::text AS tamv_minor,
              COALESCE(SUM(creator_minor), 0)::text AS creator_minor,
              COALESCE(SUM(restricted_minor), 0)::text AS restricted_minor,
              COALESCE(SUM(cost_minor), 0)::text AS cost_minor,
              COALESCE(SUM(payment_fee_minor), 0)::text AS payment_fee_minor,
              COUNT(*)::int AS transactions
         FROM public.tamv_economy_ledger_entries
        WHERE currency = $1
          AND status IN ('recorded', 'reconciled')
          AND occurred_at >= $2::timestamptz
          AND occurred_at < $3::timestamptz
        GROUP BY line_id, model
        ORDER BY tamv_minor DESC, line_id ASC`,
      [currency, bounds.start, bounds.end],
    ),
    pool.query(
      `SELECT COALESCE(SUM(amount_minor), 0)::text AS total_minor, COUNT(*)::int AS count
         FROM public.tamv_economy_fixed_costs
        WHERE currency = $1 AND period_month = $2::date`,
      [currency, `${month}-01`],
    ),
  ]);

  let grossMinor = 0n;
  let costMinor = 0n;
  let feesMinor = 0n;
  let restrictedMinor = 0n;
  let creatorMinor = 0n;
  let totalCollectedMinor = 0n;
  let transactions = 0;
  let units = 0;

  const byLine = lineResult.rows.map((row: Record<string, unknown>) => {
    const lineGross = toBigInt(row.tamv_minor);
    const lineCost = toBigInt(row.cost_minor);
    const lineFees = toBigInt(row.payment_fee_minor);
    const lineRestricted = toBigInt(row.restricted_minor);
    const lineCreator = toBigInt(row.creator_minor);
    const lineTotal = toBigInt(row.total_minor);
    const lineUnits = Number(row.units ?? 0);
    const lineTransactions = Number(row.transactions ?? 0);
    grossMinor += lineGross;
    costMinor += lineCost;
    feesMinor += lineFees;
    restrictedMinor += lineRestricted;
    creatorMinor += lineCreator;
    totalCollectedMinor += lineTotal;
    transactions += lineTransactions;
    units += lineUnits;
    return {
      lineId: String(row.line_id),
      model: String(row.model),
      units: lineUnits,
      transactions: lineTransactions,
      grossMinor: lineGross.toString(),
      tamvMinor: lineGross.toString(),
      creatorMinor: lineCreator.toString(),
      restrictedMinor: lineRestricted.toString(),
      totalMinor: lineTotal.toString(),
      costMinor: lineCost.toString(),
      paymentFeesMinor: lineFees.toString(),
    };
  });

  const fixedMinor = toBigInt(fixedResult.rows[0]?.total_minor);
  const fixedCount = Number(fixedResult.rows[0]?.count ?? 0);
  const contributionMinor = grossMinor - costMinor - feesMinor;
  const operatingMinor = contributionMinor - fixedMinor;

  return {
    schema: ECONOMY_SCHEMA,
    generatedAt: new Date().toISOString(),
    catalogStatus: "proposed" as const,
    catalogLines: REVENUE_CATALOG.length,
    period: { month, currency, start: bounds.start, end: bounds.end },
    totals: {
      grossMinor: grossMinor.toString(),
      totalCollectedMinor: totalCollectedMinor.toString(),
      costMinor: costMinor.toString(),
      paymentFeesMinor: feesMinor.toString(),
      fixedMinor: fixedMinor.toString(),
      contributionMinor: contributionMinor.toString(),
      operatingMinor: operatingMinor.toString(),
      restrictedMinor: restrictedMinor.toString(),
      creatorMinor: creatorMinor.toString(),
      transactions,
      units,
    },
    fixedCosts: { count: fixedCount, totalMinor: fixedMinor.toString() },
    byLine,
  };
}

export async function listRevenueEntries(options: { limit?: number; month?: string; currency?: string; lineId?: string } = {}) {
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 50)));
  const conditions = [];
  if (options.currency) conditions.push(eq(economyLedgerEntries.currency, normalizeCurrency(options.currency)));
  if (options.lineId) {
    const line = getRevenueLine(options.lineId);
    if (!line) throw new EconomyLedgerError("INVALID_LINE");
    conditions.push(eq(economyLedgerEntries.lineId, line.id));
  }
  if (options.month) {
    const bounds = monthBounds(options.month);
    conditions.push(gte(economyLedgerEntries.occurredAt, new Date(bounds.start)));
    conditions.push(lt(economyLedgerEntries.occurredAt, new Date(bounds.end)));
  }
  const rows = await db
    .select()
    .from(economyLedgerEntries)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(economyLedgerEntries.occurredAt))
    .limit(limit);
  return rows.map((row) => mapLedgerRow(row as unknown as Record<string, unknown>));
}
