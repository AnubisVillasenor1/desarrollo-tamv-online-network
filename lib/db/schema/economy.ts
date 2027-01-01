import { date, index, integer, jsonb, numeric, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const minorUnits = (name: string) => numeric(name, { precision: 24, scale: 0 });

/**
 * Libro de ingresos de la economía TAMV (migración 0073).
 *
 * `total_minor` es el importe cobrado; `tamv_minor` + `creator_minor` es el
 * reparto operativo y `restricted_minor` registra fondos de contabilidad
 * separada (donaciones, subvenciones, inversión). No guarda PII.
 */
export const economyLedgerEntries = pgTable("tamv_economy_ledger_entries", {
  id: text("id").primaryKey(),
  source: text("source").notNull(),
  externalId: text("external_id").notNull(),
  lineId: text("line_id").notNull(),
  model: text("model").notNull(),
  units: integer("units").notNull(),
  unitPriceMinor: minorUnits("unit_price_minor").notNull(),
  totalMinor: minorUnits("total_minor").notNull(),
  tamvMinor: minorUnits("tamv_minor").notNull(),
  creatorMinor: minorUnits("creator_minor").notNull(),
  restrictedMinor: minorUnits("restricted_minor").notNull().default("0"),
  costMinor: minorUnits("cost_minor").notNull().default("0"),
  paymentFeeMinor: minorUnits("payment_fee_minor").notNull().default("0"),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("recorded"),
  occurredAt: timestamptz("occurred_at").notNull(),
  bookpiEvidenceId: text("bookpi_evidence_id"),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("tamv_economy_ledger_entries_source_external_uq").on(table.source, table.externalId),
  index("tamv_economy_ledger_entries_occurred_idx").on(table.occurredAt),
  index("tamv_economy_ledger_entries_line_occurred_idx").on(table.lineId, table.occurredAt),
]);

export const economyFixedCosts = pgTable("tamv_economy_fixed_costs", {
  id: text("id").primaryKey(),
  periodMonth: date("period_month", { mode: "string" }).notNull(),
  lineId: text("line_id"),
  description: text("description").notNull(),
  amountMinor: minorUnits("amount_minor").notNull(),
  currency: text("currency").notNull().default("USD"),
  createdBy: text("created_by"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  index("tamv_economy_fixed_costs_period_idx").on(table.periodMonth, table.currency),
]);
