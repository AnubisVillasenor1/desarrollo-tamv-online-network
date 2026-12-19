// Isabella MLOps governance schema (mirrors migrations/0054_isabella_mlops_governance.sql).
// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.
import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const isabellaModels = pgTable(
  "isabella_models",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    modelName: varchar("model_name", { length: 255 }).notNull(),
    modelVersion: varchar("model_version", { length: 64 }).notNull(),
    weightsSha256: char("weights_sha256", { length: 64 }).notNull(),
    federationOwner: varchar("federation_owner", { length: 32 }).notNull().default("F5_SISTEMAS_COGNITIVOS"),
    status: varchar("status", { length: 32 }).notNull().default("STAGING"),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_isabella_model_version").on(t.modelName, t.modelVersion),
    index("idx_isabella_models_status").on(t.status, t.isActive),
    uniqueIndex("uq_isabella_models_one_active_per_name").on(t.modelName).where(sql`${t.isActive} = true`),
    check("chk_isabella_models_status", sql`${t.status} IN ('STAGING','PRODUCTION','DEPRECATED','ISOLATED')`),
    check("chk_isabella_models_weights_hex", sql`${t.weightsSha256} ~ '^[0-9a-f]{64}$'`),
    check("chk_isabella_models_active_only_in_production", sql`NOT ${t.isActive} OR ${t.status} = 'PRODUCTION'`),
    check("chk_isabella_models_federation_owner", sql`${t.federationOwner} ~ '^F[1-7]_[A-Z_]+$'`),
  ],
);

export const isabellaAibomManifests = pgTable(
  "isabella_aibom_manifests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    modelId: uuid("model_id")
      .notNull()
      .references(() => isabellaModels.id, { onDelete: "cascade" }),
    spdxId: varchar("spdx_id", { length: 512 }).notNull(),
    manifestJson: jsonb("manifest_json").$type<Record<string, unknown>>().notNull(),
    ed25519Signature: text("ed25519_signature").notNull(),
    signedPayloadHash: char("signed_payload_hash", { length: 64 }).notNull(),
    signerKeyId: char("signer_key_id", { length: 64 }).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_isabella_aibom_model_payload").on(t.modelId, t.signedPayloadHash),
    index("idx_isabella_aibom_model").on(t.modelId, t.createdAt),
    index("idx_isabella_aibom_spdx_id").on(t.spdxId),
    check("chk_isabella_aibom_payload_hex", sql`${t.signedPayloadHash} ~ '^[0-9a-f]{64}$'`),
    check("chk_isabella_aibom_keyid_hex", sql`${t.signerKeyId} ~ '^[0-9a-f]{64}$'`),
    check("chk_isabella_aibom_signature_nonempty", sql`length(btrim(${t.ed25519Signature})) > 0`),
    check("chk_isabella_aibom_json_object", sql`jsonb_typeof(${t.manifestJson}) = 'object'`),
  ],
);

export const isabellaDriftEvents = pgTable(
  "isabella_drift_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    modelId: uuid("model_id")
      .notNull()
      .references(() => isabellaModels.id),
    ksStatistic: doublePrecision("ks_statistic").notNull(),
    ksPValue: doublePrecision("ks_p_value").notNull(),
    psiScore: doublePrecision("psi_score").notNull(),
    mmdDistance: doublePrecision("mmd_distance").notNull(),
    driftDetected: boolean("drift_detected").notNull().default(false),
    status: varchar("status", { length: 16 }).notNull().default("UNKNOWN"),
    sampleSize: integer("sample_size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_isabella_drift_created").on(t.createdAt),
    index("idx_isabella_drift_model_created").on(t.modelId, t.createdAt),
    check("chk_isabella_drift_ks", sql`${t.ksStatistic} >= 0 AND ${t.ksStatistic} <= 1`),
    check("chk_isabella_drift_ksp", sql`${t.ksPValue} >= 0 AND ${t.ksPValue} <= 1`),
    check("chk_isabella_drift_psi", sql`${t.psiScore} >= 0`),
    check("chk_isabella_drift_mmd", sql`${t.mmdDistance} >= 0`),
    check("chk_isabella_drift_sample", sql`${t.sampleSize} > 0`),
    check("chk_isabella_drift_status", sql`${t.status} IN ('OK','CRITICAL','UNKNOWN')`),
  ],
);

export const isabellaMlJobs = pgTable(
  "isabella_ml_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobType: varchar("job_type", { length: 32 }).notNull(),
    modelId: uuid("model_id").references(() => isabellaModels.id, { onDelete: "set null" }),
    payload: jsonb("payload")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    status: varchar("status", { length: 16 }).notNull().default("QUEUED"),
    priority: integer("priority").notNull().default(100),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    leaseOwner: varchar("lease_owner", { length: 128 }),
    leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
    idempotencyKey: varchar("idempotency_key", { length: 255 }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("uq_isabella_jobs_idempotency").on(t.idempotencyKey).where(sql`${t.idempotencyKey} IS NOT NULL`),
    index("idx_isabella_jobs_dequeue").on(t.priority, t.availableAt).where(sql`${t.status} = 'QUEUED'`),
    index("idx_isabella_jobs_lease_reclaim").on(t.leaseExpiresAt).where(sql`${t.status} = 'LEASED'`),
    check("chk_isabella_jobs_type", sql`${t.jobType} IN ('RETRAIN','EVALUATE','AIBOM_ISSUE','ROLLBACK')`),
    check("chk_isabella_jobs_status", sql`${t.status} IN ('QUEUED','LEASED','SUCCEEDED','FAILED','DEAD')`),
    check("chk_isabella_jobs_attempts", sql`${t.attempts} >= 0 AND ${t.maxAttempts} > 0 AND ${t.attempts} <= ${t.maxAttempts}`),
    check(
      "chk_isabella_jobs_lease_consistency",
      sql`${t.status} <> 'LEASED' OR (${t.leaseOwner} IS NOT NULL AND ${t.leaseExpiresAt} IS NOT NULL)`,
    ),
    check("chk_isabella_jobs_payload_object", sql`jsonb_typeof(${t.payload}) = 'object'`),
  ],
);

export const isabellaCryptographicReceipts = pgTable(
  "isabella_cryptographic_receipts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    modelId: uuid("model_id")
      .notNull()
      .references(() => isabellaModels.id, { onDelete: "restrict" }),
    operationType: varchar("operation_type", { length: 64 }).notNull(),
    crownVerdict: varchar("crown_verdict", { length: 32 }).notNull(),
    allowEquationPassed: boolean("allow_equation_passed").notNull(),
    allowFactors: jsonb("allow_factors")
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    msrTransactionId: varchar("msr_transaction_id", { length: 255 }).notNull(),
    receiptHash: char("receipt_hash", { length: 64 }).notNull(),
    receiptSignature: text("receipt_signature").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_isabella_receipts_model_created").on(t.modelId, t.createdAt),
    index("idx_isabella_receipts_msr").on(t.msrTransactionId),
    check(
      "chk_isabella_receipts_operation",
      sql`${t.operationType} IN ('INFERENCE','RETRAINING','ROLLBACK','PROMOTE_PRODUCTION','AIBOM_REGISTER')`,
    ),
    check("chk_isabella_receipts_verdict", sql`${t.crownVerdict} IN ('ALLOW','DENY')`),
    check(
      "chk_isabella_receipts_consistency",
      sql`(${t.crownVerdict} = 'ALLOW') = ${t.allowEquationPassed}`,
    ),
    check("chk_isabella_receipts_hash_hex", sql`${t.receiptHash} ~ '^[0-9a-f]{64}$'`),
    check("chk_isabella_receipts_signature_nonempty", sql`length(btrim(${t.receiptSignature})) > 0`),
    check("chk_isabella_receipts_msr_nonempty", sql`length(btrim(${t.msrTransactionId})) > 0`),
    check("chk_isabella_receipts_factors_object", sql`jsonb_typeof(${t.allowFactors}) = 'object'`),
  ],
);

export type IsabellaModel = typeof isabellaModels.$inferSelect;
export type NewIsabellaModel = typeof isabellaModels.$inferInsert;
export type IsabellaAibomManifest = typeof isabellaAibomManifests.$inferSelect;
export type NewIsabellaAibomManifest = typeof isabellaAibomManifests.$inferInsert;
export type IsabellaDriftEvent = typeof isabellaDriftEvents.$inferSelect;
export type NewIsabellaDriftEvent = typeof isabellaDriftEvents.$inferInsert;
export type IsabellaMlJob = typeof isabellaMlJobs.$inferSelect;
export type NewIsabellaMlJob = typeof isabellaMlJobs.$inferInsert;
export type IsabellaCryptographicReceipt = typeof isabellaCryptographicReceipts.$inferSelect;
export type NewIsabellaCryptographicReceipt = typeof isabellaCryptographicReceipts.$inferInsert;
