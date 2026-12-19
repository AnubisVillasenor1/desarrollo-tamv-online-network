import { sql } from "drizzle-orm";
import {
  boolean, char, doublePrecision, index, integer, jsonb, pgEnum, pgTable,
  text, timestamp, uniqueIndex, uuid, varchar,
} from "drizzle-orm/pg-core";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const isabellaModelStatusEnum = pgEnum("isabella_model_status", [
  "DRAFT","STAGING","CANARY","PRODUCTION","DEPRECATED","QUARANTINED","ROLLED_BACK",
]);
export const isabellaJobStatusEnum = pgEnum("isabella_job_status", [
  "PENDING","LEASED","RUNNING","COMPLETED","FAILED","DEAD_LETTER",
]);
export const isabellaReceiptTypeEnum = pgEnum("isabella_receipt_type", [
  "INFERENCE","RETRAINING","EVALUATION","ROLLBACK","QUARANTINE_TRIGGER",
]);

export const isabellaModels = pgTable("isabella_models", {
  id: uuid("id").defaultRandom().primaryKey(),
  nativeModelId: varchar("native_model_id", { length: 180 }),
  modelName: varchar("model_name", { length: 128 }).notNull(),
  version: varchar("version", { length: 64 }).notNull(),
  framework: varchar("framework", { length: 64 }).default("OpenFL-Native").notNull(),
  weightsSha256: char("weights_sha256", { length: 64 }).notNull(),
  weightsUri: varchar("weights_uri", { length: 512 }).notNull(),
  status: isabellaModelStatusEnum("status").default("DRAFT").notNull(),
  isActive: boolean("is_active").default(false).notNull(),
  federationNodeOrigin: varchar("federation_node_origin", { length: 16 }).default("F1_IDENTIDAD").notNull(),
  createdAt: timestamptz("created_at").defaultNow().notNull(),
  updatedAt: timestamptz("updated_at").defaultNow().notNull(),
}, (table) => [
  uniqueIndex("isabella_models_name_version_unique").on(table.modelName, table.version),
  index("idx_isabella_models_status_active").on(table.status, table.isActive),
  index("idx_isabella_models_sha256").on(table.weightsSha256),
  index("idx_isabella_models_latest_version").on(table.modelName, table.createdAt.desc()),
  uniqueIndex("idx_isabella_models_native_artifact").on(table.nativeModelId).where(sql`${table.nativeModelId} IS NOT NULL`),
]);

export const isabellaAibomManifests = pgTable("isabella_aibom_manifests", {
  id: uuid("id").defaultRandom().primaryKey(),
  modelId: uuid("model_id").notNull().references(() => isabellaModels.id, { onDelete: "restrict" }),
  spdxId: varchar("spdx_id", { length: 256 }).notNull().unique(),
  schemaVersion: varchar("schema_version", { length: 32 }).default("3.0.0-AI").notNull(),
  manifestJson: jsonb("manifest_json").$type<Record<string, unknown>>().notNull(),
  signedPayloadHash: char("signed_payload_hash", { length: 64 }).notNull(),
  ed25519Signature: text("ed25519_signature").notNull(),
  signerPublicKeyHex: char("signer_public_key_hex", { length: 64 }).notNull(),
  federationNodeId: varchar("federation_node_id", { length: 16 }).default("F4_CONOCIMIENTO").notNull(),
  verifiedAt: timestamptz("verified_at"),
  createdAt: timestamptz("created_at").defaultNow().notNull(),
}, (table) => [
  index("idx_isabella_aibom_model_id").on(table.modelId, table.createdAt.desc()),
]);

export const isabellaDriftEvents = pgTable("isabella_drift_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  modelId: uuid("model_id").notNull().references(() => isabellaModels.id, { onDelete: "restrict" }),
  featureName: varchar("feature_name", { length: 128 }).notNull(),
  ksStatistic: doublePrecision("ks_statistic").notNull(),
  ksPValue: doublePrecision("ks_p_value").notNull(),
  psiScore: doublePrecision("psi_score").notNull(),
  mmdDistance: doublePrecision("mmd_distance").notNull(),
  driftDetected: boolean("drift_detected").default(false).notNull(),
  sampleSizeReference: integer("sample_size_reference").notNull(),
  sampleSizeCurrent: integer("sample_size_current").notNull(),
  evaluatedAt: timestamptz("evaluated_at").defaultNow().notNull(),
}, (table) => [
  index("idx_isabella_drift_model_eval").on(table.modelId, table.evaluatedAt.desc()),
  index("idx_isabella_drift_detected").on(table.driftDetected, table.evaluatedAt.desc()),
]);

export const isabellaMLJobs = pgTable("isabella_ml_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobType: varchar("job_type", { length: 64 }).notNull(),
  modelId: uuid("model_id").references(() => isabellaModels.id, { onDelete: "set null" }),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
  result: jsonb("result").$type<Record<string, unknown>>(),
  resultSha256: char("result_sha256", { length: 64 }),
  status: isabellaJobStatusEnum("status").default("PENDING").notNull(),
  leaseOwner: varchar("lease_owner", { length: 128 }),
  leaseToken: uuid("lease_token"),
  leasedUntil: timestamptz("leased_until"),
  attempts: integer("attempts").default(0).notNull(),
  maxAttempts: integer("max_attempts").default(5).notNull(),
  lastError: varchar("last_error", { length: 2048 }),
  scheduledAt: timestamptz("scheduled_at").defaultNow().notNull(),
  completedAt: timestamptz("completed_at"),
  createdAt: timestamptz("created_at").defaultNow().notNull(),
}, (table) => [
  index("idx_isabella_jobs_queue").on(table.status, table.scheduledAt, table.createdAt),
  index("idx_isabella_jobs_lease").on(table.leasedUntil),
]);

export const isabellaCryptographicReceipts = pgTable("isabella_cryptographic_receipts", {
  id: uuid("id").defaultRandom().primaryKey(),
  receiptType: isabellaReceiptTypeEnum("receipt_type").notNull(),
  modelId: uuid("model_id").notNull().references(() => isabellaModels.id, { onDelete: "restrict" }),
  aibomManifestId: uuid("aibom_manifest_id").references(() => isabellaAibomManifests.id, { onDelete: "restrict" }),
  inputHash: char("input_hash", { length: 64 }).notNull(),
  outputHash: char("output_hash", { length: 64 }).notNull(),
  policyDecision: jsonb("policy_decision").$type<Record<string, unknown>>().notNull(),
  heptaQuorumValid: boolean("hepta_quorum_valid").notNull(),
  ed25519Signature: text("ed25519_signature").notNull(),
  signerNode: varchar("signer_node", { length: 16 }).notNull(),
  prevReceiptHash: char("prev_receipt_hash", { length: 64 }).notNull(),
  receiptHash: char("receipt_hash", { length: 64 }).notNull().unique(),
  createdAt: timestamptz("created_at").defaultNow().notNull(),
}, (table) => [
  index("idx_isabella_receipts_model").on(table.modelId, table.createdAt.desc(), table.id),
]);

export type IsabellaModel = InferSelectModel<typeof isabellaModels>;
export type NewIsabellaModel = InferInsertModel<typeof isabellaModels>;
export type IsabellaAibomManifest = InferSelectModel<typeof isabellaAibomManifests>;
export type IsabellaMLJob = InferSelectModel<typeof isabellaMLJobs>;
export type IsabellaCryptographicReceipt = InferSelectModel<typeof isabellaCryptographicReceipts>;
