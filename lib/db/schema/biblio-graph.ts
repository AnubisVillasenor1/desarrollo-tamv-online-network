import {
  bigint,
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "../schema";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/**
 * Durable storage contract for the BiblioGraph vertical slice.
 * JSON payloads are validated by the service boundary before writes; SQL
 * constraints still enforce owner scope, referential integrity and sequence uniqueness.
 */
export const biblioGraphEntities = pgTable("biblio_graph_entities", {
  id: varchar("id", { length: 256 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: varchar("kind", { length: 64 }).notNull(),
  state: varchar("state", { length: 32 }).notNull().default("DISCOVERED"),
  revision: bigint("revision", { mode: "number" }).notNull().default(1),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("biblio_graph_entities_owner_id_id_uq").on(table.ownerId, table.id),
  index("biblio_graph_entities_owner_kind_updated_idx").on(table.ownerId, table.kind, table.updatedAt.desc()),
  index("biblio_graph_entities_owner_state_idx").on(table.ownerId, table.state),
]);

export const biblioGraphEdges = pgTable("biblio_graph_edges", {
  edgeId: varchar("edge_id", { length: 128 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  sourceId: varchar("source_id", { length: 256 }).notNull(),
  targetId: varchar("target_id", { length: 256 }).notNull(),
  relation: varchar("relation", { length: 64 }).notNull(),
  assertionStatus: varchar("assertion_status", { length: 32 }).notNull().default("PROPOSED"),
  revision: bigint("revision", { mode: "number" }).notNull().default(1),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  foreignKey({
    columns: [table.ownerId, table.sourceId],
    foreignColumns: [biblioGraphEntities.ownerId, biblioGraphEntities.id],
    name: "biblio_graph_edges_source_owner_fk",
  }).onDelete("restrict"),
  foreignKey({
    columns: [table.ownerId, table.targetId],
    foreignColumns: [biblioGraphEntities.ownerId, biblioGraphEntities.id],
    name: "biblio_graph_edges_target_owner_fk",
  }).onDelete("restrict"),
  uniqueIndex("biblio_graph_edges_owner_edge_uq").on(table.ownerId, table.edgeId),
  index("biblio_graph_edges_owner_source_idx").on(table.ownerId, table.sourceId),
  index("biblio_graph_edges_owner_target_idx").on(table.ownerId, table.targetId),
  index("biblio_graph_edges_owner_relation_idx").on(table.ownerId, table.relation),
]);

export const biblioGraphAuditEvents = pgTable("biblio_graph_audit_events", {
  eventId: varchar("event_id", { length: 128 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  principalId: text("principal_id").notNull(),
  action: varchar("action", { length: 64 }).notNull(),
  resourceId: varchar("resource_id", { length: 256 }).notNull(),
  decisionId: varchar("decision_id", { length: 256 }).notNull(),
  policyVersion: varchar("policy_version", { length: 128 }).notNull(),
  payloadHashSha256: varchar("payload_hash_sha256", { length: 64 }).notNull(),
  previousHashSha256: varchar("previous_hash_sha256", { length: 64 }),
  eventHashSha256: varchar("event_hash_sha256", { length: 64 }).notNull(),
  occurredAt: timestamptz("occurred_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("biblio_graph_audit_owner_sequence_uq").on(table.ownerId, table.sequence),
  uniqueIndex("biblio_graph_audit_owner_event_hash_uq").on(table.ownerId, table.eventHashSha256),
  index("biblio_graph_audit_owner_created_idx").on(table.ownerId, table.createdAt.desc()),
]);
