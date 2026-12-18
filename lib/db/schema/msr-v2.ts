import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  customType,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/**
 * Transactional MSR v2 persistence.
 *
 * Identity is derived from the authenticated Better Auth session, never from
 * caller-controlled tenant/principal headers. The receipt JSON is retained so
 * the exact signed envelope can be exported and verified later.
 */
export const msrIdempotencyKeys = pgTable(
  "msr_idempotency_keys",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    tenantId: varchar("tenant_id", { length: 64 }).notNull().default("default"),
    principalId: varchar("principal_id", { length: 128 }).notNull(),
    idempotencyScope: varchar("idempotency_scope", { length: 128 }).notNull(),
    idempotencyKey: varchar("idempotency_key", { length: 256 }).notNull(),
    requestHash: varchar("request_hash", { length: 64 }).notNull(),
    status: varchar("status", { length: 32 }).notNull().default("processing"),
    responseStatusCode: varchar("response_status_code", { length: 8 }),
    responseBody: jsonb("response_body").$type<Record<string, unknown> | null>(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at"),
  },
  (table) => [
    uniqueIndex("idx_msr_idempotency_strict_uniq").on(
      table.tenantId,
      table.principalId,
      table.idempotencyScope,
      table.idempotencyKey,
    ),
  ],
);

export const msrReceipts = pgTable(
  "msr_receipts",
  {
    id: varchar("id", { length: 128 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 64 }).notNull().default("default"),
    principalId: varchar("principal_id", { length: 128 }).notNull(),
    operation: varchar("operation", { length: 128 }).notNull(),
    policyId: varchar("policy_id", { length: 128 }).notNull(),
    policyVersion: varchar("policy_version", { length: 32 }).notNull(),
    canonicalPayloadHash: varchar("canonical_payload_hash", { length: 64 }).notNull(),
    checkpointRoot: varchar("checkpoint_root", { length: 71 }),
    merkleLeafIndex: bigint("merkle_leaf_index", { mode: "number" }),
    evidenceState: varchar("evidence_state", { length: 32 })
      .$type<"AUTHORIZED" | "COMMITTED" | "FINALIZED" | "MANUAL_REVIEW" | "REJECTED">()
      .notNull(),
    signatureAlgorithm: varchar("signature_algorithm", { length: 32 }).notNull(),
    signatureValue: text("signature_value").notNull(),
    publicKeyFingerprint: varchar("public_key_fingerprint", { length: 64 }).notNull(),
    payloadMetadata: jsonb("payload_metadata").$type<Record<string, unknown>>().notNull(),
    receipt: jsonb("receipt").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("idx_msr_receipts_tenant_op").on(table.tenantId, table.operation, table.createdAt.desc()),
    index("idx_msr_receipts_checkpoint").on(table.checkpointRoot).where(sql`${table.checkpointRoot} IS NOT NULL`),
    index("idx_msr_receipts_state").on(table.evidenceState, table.createdAt.desc()),
  ],
);

export const msrOutbox = pgTable(
  "msr_outbox",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    receiptId: varchar("receipt_id", { length: 128 })
      .notNull()
      .references(() => msrReceipts.id, { onDelete: "restrict" }),
    eventType: varchar("event_type", { length: 64 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: varchar("status", { length: 32 }).notNull().default("pending"),
    retryCount: bigint("retry_count", { mode: "number" }).notNull().default(0),
    claimedAt: timestamptz("claimed_at"),
    lastErrorCode: varchar("last_error_code", { length: 64 }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    dispatchedAt: timestamptz("dispatched_at"),
  },
  (table) => [
    uniqueIndex("idx_msr_outbox_receipt_event_uniq").on(table.receiptId, table.eventType),
    index("idx_msr_outbox_pending")
      .on(table.status, table.createdAt, table.id)
      .where(sql`${table.status} IN ('pending', 'failed')`),
  ],
);


/**
 * MSR-F v2 federation persistence. These Drizzle declarations mirror
 * migrations/0032, 0035 and 0036. The runtime still uses explicit parameterized
 * SQL for SERIALIZABLE transactions and lane-specific advisory locking.
 */
export const msrV2Federations = pgTable("msr_v2_federations", {
  federationId: smallint("federation_id").primaryKey(),
  name: text("name").notNull(),
  requireQuorum: boolean("require_quorum").notNull().default(true),
  active: boolean("active").notNull().default(true),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("msr_v2_federations_name_uq").on(table.name),
]);

export const msrV2Epochs = pgTable("msr_v2_epochs", {
  federationId: smallint("federation_id").notNull().references(() => msrV2Federations.federationId, { onDelete: "restrict" }),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  quorum: integer("quorum").notNull(),
  allowedAlgs: text("allowed_algs").array().notNull().default(sql`ARRAY['ed25519']::text[]`),
  prevEpochCertSha256: text("prev_epoch_cert_sha256"),
  sealed: boolean("sealed").notNull().default(false),
  activatedAt: timestamptz("activated_at").notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: "msr_v2_epochs_pkey", columns: [table.federationId, table.epoch] }),
  check("msr_v2_epochs_quorum_positive", sql`${table.quorum} >= 1`),
]);

export const msrV2Validators = pgTable("msr_v2_validators", {
  federationId: smallint("federation_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  validatorId: text("validator_id").notNull(),
  alg: text("alg").notNull().default("ed25519"),
  publicKey: bytea("public_key").notNull(),
}, (table) => [
  primaryKey({ name: "msr_v2_validators_pkey", columns: [table.federationId, table.epoch, table.validatorId] }),
  foreignKey({
    name: "msr_v2_validators_epoch_fkey",
    columns: [table.federationId, table.epoch],
    foreignColumns: [msrV2Epochs.federationId, msrV2Epochs.epoch],
  }).onDelete("restrict"),
]);

export const msrV2Votes = pgTable("msr_v2_votes", {
  federationId: smallint("federation_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  parentHash: text("parent_hash").notNull(),
  slot: smallint("slot").notNull(),
  validatorId: text("validator_id").notNull(),
  lane: text("lane").$type<"strong_k1" | "eventual_kn">().notNull().default("strong_k1"),
  childHash: text("child_hash").notNull(),
  alg: text("alg").notNull(),
  signature: bytea("signature").notNull(),
  hlcP: bigint("hlc_p", { mode: "number" }).notNull(),
  hlcL: integer("hlc_l").notNull(),
  receivedAt: timestamptz("received_at").notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: "msr_v2_votes_pkey", columns: [table.federationId, table.epoch, table.parentHash, table.slot, table.validatorId, table.childHash, table.lane] }),
  uniqueIndex("idx_msr_v2_strong_validator_single_vote")
    .on(table.federationId, table.epoch, table.parentHash, table.slot, table.validatorId)
    .where(sql`${table.lane} = 'strong_k1'`),
  foreignKey({
    name: "msr_v2_votes_validator_fkey",
    columns: [table.federationId, table.epoch, table.validatorId],
    foreignColumns: [msrV2Validators.federationId, msrV2Validators.epoch, msrV2Validators.validatorId],
  }).onDelete("restrict"),
  index("idx_msr_v2_votes_child_lane").on(table.federationId, table.epoch, table.parentHash, table.slot, table.lane, table.childHash),
]);

export const msrV2QuorumCerts = pgTable("msr_v2_quorum_certs", {
  federationId: smallint("federation_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  parentHash: text("parent_hash").notNull(),
  slot: smallint("slot").notNull(),
  childHash: text("child_hash").notNull(),
  lane: text("lane").$type<"strong_k1" | "eventual_kn">().notNull(),
  signers: text("signers").array().notNull(),
  signatures: jsonb("signatures").$type<Array<{ validator: string; alg: string; sig: string }>>().notNull(),
  // Nullable only for certificates created before migration 0044; all new rows
  // are forced to persist the exact signed body by a PostgreSQL trigger.
  certificateBody: jsonb("certificate_body").$type<{
    v: 2;
    federation: number;
    epoch: number;
    lane: "strong_k1" | "eventual_kn";
    slot: number;
    parent: string;
    child: string;
    hlc: { p: number; l: number; node: string };
  }>(),
  certSha256: text("cert_sha256").primaryKey(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  check("msr_v2_quorum_certs_body_object_check", sql`${table.certificateBody} IS NULL OR jsonb_typeof(${table.certificateBody}) = 'object'`),
  foreignKey({
    name: "msr_v2_quorum_certs_epoch_fkey",
    columns: [table.federationId, table.epoch],
    foreignColumns: [msrV2Epochs.federationId, msrV2Epochs.epoch],
  }).onDelete("restrict"),
  uniqueIndex("msr_v2_quorum_certs_composite_uq").on(
    table.certSha256, table.federationId, table.epoch, table.parentHash, table.childHash, table.lane, table.slot,
  ),
  uniqueIndex("idx_msr_v2_strong_cert_single_child_per_slot")
    .on(table.federationId, table.epoch, table.parentHash, table.slot)
    .where(sql`${table.lane} = 'strong_k1'`),
]);

export const msrV2ReceiptEdges = pgTable("msr_v2_receipt_edges", {
  federationId: smallint("federation_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  parentHash: text("parent_hash").notNull(),
  childHash: text("child_hash").notNull(),
  slot: smallint("slot").notNull(),
  lane: text("lane").$type<"strong_k1" | "eventual_kn">().notNull(),
  certSha256: text("cert_sha256").notNull(),
  checkpointId: text("checkpoint_id"),
  proofHash: text("proof_hash"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: "msr_v2_receipt_edges_pkey", columns: [table.federationId, table.childHash] }),
  foreignKey({
    name: "msr_v2_receipt_edges_epoch_fkey",
    columns: [table.federationId, table.epoch],
    foreignColumns: [msrV2Epochs.federationId, msrV2Epochs.epoch],
  }).onDelete("restrict"),
  foreignKey({
    name: "msr_v2_receipt_edges_cert_fkey",
    columns: [table.certSha256, table.federationId, table.epoch, table.parentHash, table.childHash, table.lane, table.slot],
    foreignColumns: [
      msrV2QuorumCerts.certSha256, msrV2QuorumCerts.federationId, msrV2QuorumCerts.epoch,
      msrV2QuorumCerts.parentHash, msrV2QuorumCerts.childHash, msrV2QuorumCerts.lane, msrV2QuorumCerts.slot,
    ],
  }).onDelete("restrict"),
  uniqueIndex("idx_msr_v2_strong_single_child")
    .on(table.federationId, table.epoch, table.parentHash, table.slot)
    .where(sql`${table.lane} = 'strong_k1'`),
]);

export const msrV2HwmAttestations = pgTable("msr_v2_hwm_attestations", {
  federationId: smallint("federation_id").notNull().references(() => msrV2Federations.federationId, { onDelete: "restrict" }),
  attesterId: text("attester_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  height: bigint("height", { mode: "number" }).notNull(),
  headCertSha256: text("head_cert_sha256").notNull(),
  signature: bytea("signature").notNull(),
  observedAt: timestamptz("observed_at").notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: "msr_v2_hwm_attestations_pkey", columns: [table.federationId, table.attesterId, table.epoch, table.height] }),
  index("idx_msr_v2_hwm_attestations_epoch_height").on(table.federationId, table.epoch, table.height.desc(), table.attesterId),
]);

export const msrV2HwmHeads = pgTable("msr_v2_hwm_heads", {
  federationId: smallint("federation_id").notNull().references(() => msrV2Federations.federationId, { onDelete: "restrict" }),
  validatorId: text("validator_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  height: bigint("height", { mode: "number" }).notNull(),
  headCertSha256: text("head_cert_sha256").notNull(),
  stateHash: text("state_hash").notNull(),
  signature: bytea("signature").notNull(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: "msr_v2_hwm_heads_pkey", columns: [table.federationId, table.validatorId] }),
  index("idx_msr_v2_hwm_heads_height").on(table.federationId, table.epoch, table.height),
]);


/** Durable BookPI hand-off; business payload columns are immutable in SQL. */
export const msrV2BookPiOutbox = pgTable("msr_v2_bookpi_outbox", {
  eventId: text("event_id").primaryKey(),
  eventType: text("event_type").notNull(),
  federationId: smallint("federation_id").notNull(),
  epoch: bigint("epoch", { mode: "number" }).notNull(),
  aggregateSha256: text("aggregate_sha256").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  payloadSha256: text("payload_sha256").notNull(),
  status: text("status").$type<"pending" | "processing" | "dispatched" | "dead_letter">().notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  availableAt: timestamptz("available_at").notNull().defaultNow(),
  leaseOwner: text("lease_owner"),
  leaseExpiresAt: timestamptz("lease_expires_at"),
  lastError: text("last_error"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  deliveredAt: timestamptz("delivered_at"),
}, (table) => [
  index("idx_msr_v2_bookpi_outbox_pending")
    .on(table.availableAt, table.createdAt, table.eventId)
    .where(sql`${table.status} = 'pending'`),
  index("idx_msr_v2_bookpi_outbox_expired_lease")
    .on(table.leaseExpiresAt, table.createdAt, table.eventId)
    .where(sql`${table.status} = 'processing'`),
  index("idx_msr_v2_bookpi_outbox_dead_letter")
    .on(table.createdAt, table.eventId)
    .where(sql`${table.status} = 'dead_letter'`),
  check("msr_v2_bookpi_outbox_lease_tuple_check", sql`(
    (${table.status} = 'processing'
      AND ${table.leaseOwner} IS NOT NULL
      AND length(btrim(${table.leaseOwner})) BETWEEN 1 AND 128
      AND ${table.leaseExpiresAt} IS NOT NULL)
    OR
    (${table.status} <> 'processing'
      AND ${table.leaseOwner} IS NULL
      AND ${table.leaseExpiresAt} IS NULL)
  )`),
]);


/**
 * BookPI event sink compatible with services/isabella/src/bookpi.
 * Sequence uniqueness is scoped to actor; RLS selects one actor hash chain.
 */
export const bookPiEvents = pgTable("bookpi_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  prevHash: text("prev_hash").notNull(),
  eventTimestamp: timestamptz("timestamp").notNull(),
  actorId: text("actor_id").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  schemaVersion: text("schema_version").notNull(),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  header: jsonb("header").$type<Record<string, unknown>>().notNull(),
  hash: text("hash").notNull(),
  integrity: text("integrity").notNull(),
  canonical: text("canonical").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("idx_bookpi_events_actor_sequence").on(table.actorId, table.sequence),
  index("idx_bookpi_events_actor_timestamp").on(table.actorId, table.eventTimestamp.desc()),
  index("idx_bookpi_events_actor_type").on(table.actorId, table.type),
]);
