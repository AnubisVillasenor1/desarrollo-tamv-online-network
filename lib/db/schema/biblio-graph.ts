import {
  bigint,
  boolean,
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


/** Durable license/right-basis decisions. Validation still occurs in the service layer. */
export const biblioGraphLicenseAssignments = pgTable("biblio_graph_license_assignments", {
  assignmentId: varchar("assignment_id", { length: 128 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  assetId: varchar("asset_id", { length: 256 }).notNull(),
  packageName: varchar("package_name", { length: 256 }).notNull(),
  domain: varchar("domain", { length: 40 }).notNull(),
  spdxExpression: varchar("spdx_expression", { length: 256 }).notNull(),
  publicDistribution: boolean("public_distribution").notNull().default(false),
  approvedBy: text("approved_by").notNull(),
  approvedAt: timestamptz("approved_at").notNull(),
  rightsBasis: varchar("rights_basis", { length: 32 }).notNull(),
  instrumentRef: text("instrument_ref"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("biblio_graph_license_owner_assignment_uq").on(table.ownerId, table.assignmentId),
  index("biblio_graph_license_owner_asset_idx").on(table.ownerId, table.assetId, table.approvedAt.desc()),
]);

/** Contributor review gates are persisted independently of repository commit metadata. */
export const biblioGraphContributions = pgTable("biblio_graph_contributions", {
  contributionId: varchar("contribution_id", { length: 128 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  repositoryId: varchar("repository_id", { length: 256 }).notNull(),
  contributorId: text("contributor_id").notNull(),
  commitSha: varchar("commit_sha", { length: 64 }).notNull(),
  affectedFiles: jsonb("affected_files").$type<string[]>().notNull(),
  declaredLicense: varchar("declared_license", { length: 256 }).notNull(),
  rightsDeclarationRef: text("rights_declaration_ref"),
  reviewStatus: varchar("review_status", { length: 24 }).notNull().default("SUBMITTED"),
  technicalReviewPassed: boolean("technical_review_passed").notNull().default(false),
  securityReviewPassed: boolean("security_review_passed").notNull().default(false),
  licenseReviewPassed: boolean("license_review_passed").notNull().default(false),
  acceptedAt: timestamptz("accepted_at"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("biblio_graph_contribution_owner_id_uq").on(table.ownerId, table.contributionId),
  index("biblio_graph_contributions_owner_status_idx").on(table.ownerId, table.reviewStatus, table.updatedAt.desc()),
  index("biblio_graph_contributions_repo_commit_idx").on(table.ownerId, table.repositoryId, table.commitSha),
]);

/** Governance decisions preserve the evidence references and predecessor identifier. */
export const biblioGraphGovernanceDecisions = pgTable("biblio_graph_governance_decisions", {
  decisionId: varchar("decision_id", { length: 128 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  subjectId: varchar("subject_id", { length: 256 }).notNull(),
  decisionType: varchar("decision_type", { length: 32 }).notNull(),
  proposerId: text("proposer_id").notNull(),
  approverIds: jsonb("approver_ids").$type<string[]>().notNull().default([]),
  rationale: text("rationale").notNull(),
  supportingEvidenceIds: jsonb("supporting_evidence_ids").$type<string[]>().notNull().default([]),
  previousDecisionId: varchar("previous_decision_id", { length: 128 }),
  effectiveAt: timestamptz("effective_at").notNull(),
  status: varchar("status", { length: 16 }).notNull().default("PROPOSED"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("biblio_graph_decision_owner_id_uq").on(table.ownerId, table.decisionId),
  index("biblio_graph_decisions_owner_subject_idx").on(table.ownerId, table.subjectId, table.effectiveAt.desc()),
  index("biblio_graph_decisions_owner_status_idx").on(table.ownerId, table.status, table.effectiveAt.desc()),
]);

/** Telemetry schema deliberately excludes free-form prompt/document fields. */
export const biblioGraphOperationalEvents = pgTable("biblio_graph_operational_events", {
  eventId: varchar("event_id", { length: 128 }).primaryKey(),
  ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  operationId: varchar("operation_id", { length: 128 }).notNull(),
  component: varchar("component", { length: 128 }).notNull(),
  operation: varchar("operation", { length: 128 }).notNull(),
  startedAt: timestamptz("started_at").notNull(),
  completedAt: timestamptz("completed_at"),
  status: varchar("status", { length: 16 }).notNull(),
  durationMs: bigint("duration_ms", { mode: "number" }),
  errorCode: varchar("error_code", { length: 128 }),
  traceId: varchar("trace_id", { length: 128 }),
  policyDecisionId: varchar("policy_decision_id", { length: 128 }),
  metadata: jsonb("metadata").$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  eventHashSha256: varchar("event_hash_sha256", { length: 64 }).notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("biblio_graph_operational_owner_event_uq").on(table.ownerId, table.eventId),
  uniqueIndex("biblio_graph_operational_owner_hash_uq").on(table.ownerId, table.eventHashSha256),
  index("biblio_graph_operational_owner_component_idx").on(table.ownerId, table.component, table.createdAt.desc()),
  index("biblio_graph_operational_owner_operation_idx").on(table.ownerId, table.operationId),
]);
