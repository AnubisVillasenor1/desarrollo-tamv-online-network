import { sql } from "drizzle-orm"
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core"

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" })

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("member"),
  createdAt: timestamptz("createdAt").notNull().defaultNow(),
  updatedAt: timestamptz("updatedAt").notNull().defaultNow(),
})

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamptz("expiresAt").notNull(),
  token: text("token").notNull(),
  createdAt: timestamptz("createdAt").notNull().defaultNow(),
  updatedAt: timestamptz("updatedAt").notNull().defaultNow(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
})

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: timestamptz("accessTokenExpiresAt"),
  refreshTokenExpiresAt: timestamptz("refreshTokenExpiresAt"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamptz("createdAt").notNull().defaultNow(),
  updatedAt: timestamptz("updatedAt").notNull().defaultNow(),
})

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamptz("expiresAt").notNull(),
  createdAt: timestamptz("createdAt").defaultNow(),
  updatedAt: timestamptz("updatedAt").defaultNow(),
})

export const accountPolicyConsents = pgTable("account_policy_consents", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  policyKey: text("policy_key").notNull(),
  policyVersion: text("policy_version").notNull(),
  policyPath: text("policy_path").notNull(),
  source: text("source").notNull().default("signup"),
  acceptedAt: timestamptz("accepted_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("account_policy_consents_user_policy_version_uq").on(table.userId, table.policyKey, table.policyVersion),
  index("account_policy_consents_user_accepted_idx").on(table.userId, table.acceptedAt),
])

export const communityApplications = pgTable("community_applications", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  track: text("track").$type<"member" | "research">().notNull(),
  displayName: text("display_name").notNull(),
  statement: text("statement").notNull(),
  contribution: text("contribution").notNull(),
  links: text("links").array().notNull().default(sql`ARRAY[]::text[]`),
  publicDisplay: boolean("public_display").notNull().default(false),
  status: text("status").$type<"submitted" | "under_review" | "accepted" | "declined" | "withdrawn">().notNull().default("submitted"),
  decisionNote: text("decision_note"),
  decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
  decidedAt: timestamptz("decided_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("community_applications_open_track_uq").on(table.userId, table.track).where(sql`${table.status} IN ('submitted', 'under_review')`),
  index("community_applications_user_created_idx").on(table.userId, table.createdAt),
  index("community_applications_queue_idx").on(table.status, table.createdAt),
])

export const communityMemberships = pgTable("community_memberships", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  applicationId: text("application_id").notNull().references(() => communityApplications.id, { onDelete: "restrict" }),
  track: text("track").$type<"member" | "research">().notNull(),
  status: text("status").$type<"active" | "suspended" | "revoked">().notNull().default("active"),
  acceptedAt: timestamptz("accepted_at").notNull().defaultNow(),
  acceptedBy: text("accepted_by").references(() => user.id, { onDelete: "set null" }),
  revocationReason: text("revocation_reason"),
  revokedAt: timestamptz("revoked_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("community_memberships_application_uq").on(table.applicationId),
  uniqueIndex("community_memberships_live_track_uq").on(table.userId, table.track).where(sql`${table.status} IN ('active', 'suspended')`),
  index("community_memberships_status_accepted_idx").on(table.status, table.acceptedAt),
])

export const communityMembershipEvents = pgTable("community_membership_events", {
  id: text("id").primaryKey(),
  applicationId: text("application_id").notNull().references(() => communityApplications.id, { onDelete: "restrict" }),
  membershipId: text("membership_id").references(() => communityMemberships.id, { onDelete: "set null" }),
  actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").$type<
    "submitted" | "withdrawn" | "under_review" | "accepted" | "declined" | "suspended" | "reactivated" | "revoked"
  >().notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  note: text("note"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  index("community_membership_events_application_idx").on(table.applicationId, table.createdAt),
  index("community_membership_events_actor_idx").on(table.actorUserId, table.createdAt),
])

export const membershipSubscriptions = pgTable("membership_subscriptions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  planId: text("plan_id").notNull(),
  status: text("status").notNull().default("pending"),
  /** Solo planes heredados en pesos (229/699). Nulo en los niveles USD. */
  amountMxn: integer("amount_mxn"),
  /** Importe en la unidad menor de `currency` (centavos). */
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").$type<"mxn" | "usd">().notNull().default("mxn"),
  billingInterval: text("billing_interval").$type<"month" | "year">().notNull().default("month"),
  businessName: text("business_name"),
  businessWebsite: text("business_website"),
  termsVersion: text("terms_version").notNull(),
  termsAcceptedAt: timestamptz("terms_accepted_at").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeCheckoutSessionId: text("stripe_checkout_session_id"),
  stripeCheckoutUrl: text("stripe_checkout_url"),
  currentPeriodStart: timestamptz("current_period_start"),
  currentPeriodEnd: timestamptz("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  stripeEventCreated: integer("stripe_event_created").notNull().default(0),
  stripeCheckoutEventCreated: integer("stripe_checkout_event_created").notNull().default(0),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const creatorStripeAccounts = pgTable("creator_stripe_accounts", {
  userId: text("user_id").primaryKey(),
  stripeAccountId: text("stripe_account_id").notNull().unique(),
  country: text("country").notNull(),
  onboardingStatus: text("onboarding_status").$type<"pending" | "restricted" | "enabled" | "disabled">().notNull().default("pending"),
  chargesEnabled: boolean("charges_enabled").notNull().default(false),
  payoutsEnabled: boolean("payouts_enabled").notNull().default(false),
  detailsSubmitted: boolean("details_submitted").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  stripeIdempotencyKey: text("stripe_idempotency_key").unique(),
})

export const creatorMarketplaceProducts = pgTable("creator_marketplace_products", {
  id: text("id").primaryKey(),
  sellerUserId: text("seller_user_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  priceMinor: integer("price_minor").notNull(),
  currency: text("currency").$type<"usd" | "mxn">().notNull().default("usd"),
  status: text("status").$type<"pending_review" | "approved" | "rejected" | "archived">().notNull().default("pending_review"),
  platformFeePercent: smallint("platform_fee_percent").notNull().default(25),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  reviewedBy: text("reviewed_by"),
  reviewedAt: timestamptz("reviewed_at"),
}, (table) => [
  index("creator_marketplace_products_public_idx").on(table.status, table.createdAt),
  index("creator_marketplace_products_seller_idx").on(table.sellerUserId, table.createdAt),
])

export const billingWebhookEvents = pgTable("billing_webhook_events", {
  eventId: text("event_id").primaryKey(),
  eventType: text("event_type").notNull(),
  receivedAt: timestamptz("received_at").notNull().defaultNow(),
  processedAt: timestamptz("processed_at").notNull().defaultNow(),
})

export const memberCourseProgress = pgTable("member_course_progress", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  courseSlug: text("course_slug").notNull(),
  moduleId: text("module_id").notNull(),
  completedAt: timestamptz("completed_at").notNull().defaultNow(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const researchTopics = pgTable("research_topics", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  slug: text("slug").notNull(),
  area: text("area").notNull(),
  titleEs: text("title_es").notNull(),
  titleEn: text("title_en").notNull(),
  questionEs: text("question_es").notNull(),
  questionEn: text("question_en").notNull(),
  contributorsEs: text("contributors_es").notNull(),
  contributorsEn: text("contributors_en").notNull(),
  formatEs: text("format_es").notNull(),
  formatEn: text("format_en").notNull(),
  modes: text("modes").array().notNull().default(sql`ARRAY[]::text[]`),
  status: text("status").notNull().default("open"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const researchProjects = pgTable("research_projects", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().default("system"),
  slug: text("slug").notNull(),
  category: text("category").notNull(),
  titleEs: text("title_es").notNull(),
  titleEn: text("title_en").notNull(),
  subtitleEs: text("subtitle_es").notNull(),
  subtitleEn: text("subtitle_en").notNull(),
  descriptionEs: text("description_es").notNull(),
  descriptionEn: text("description_en").notNull(),
  maturity: text("maturity").notNull(),
  limitsEs: text("limits_es").notNull(),
  limitsEn: text("limits_en").notNull(),
  sourceUrl: text("source_url"),
  sourceCommit: text("source_commit"),
  license: text("license"),
  verificationStatus: text("verification_status").notNull().default("unverified"),
  visibility: text("visibility").notNull().default("public"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const researcherProfiles = pgTable("researcher_profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  publicName: text("public_name").notNull(),
  roleCode: text("role_code"),
  tri: text("tri"),
  orcid: text("orcid"),
  isni: text("isni"),
  affiliation: text("affiliation"),
  researchLines: text("research_lines").array().notNull().default(sql`ARRAY[]::text[]`),
  isPublic: boolean("is_public").notNull().default(false),
  verificationStatus: text("verification_status").notNull().default("declared"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const researchProposals = pgTable("research_proposals", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  topicId: text("topic_id"),
  title: text("title").notNull(),
  abstract: text("abstract").notNull(),
  proposalType: text("proposal_type").notNull().default("article"),
  status: text("status").notNull().default("received"),
  visibility: text("visibility").notNull().default("private"),
  shareConsent: boolean("share_consent").notNull().default(false),
  license: text("license"),
  sourceUrl: text("source_url"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  publishedAt: timestamptz("published_at"),
})

export const proposalEvents = pgTable("proposal_events", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  proposalId: text("proposal_id").notNull(),
  action: text("action").notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status"),
  detail: text("detail"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  previousHash: text("previous_hash"),
  eventHash: text("event_hash"),
  canonicalPayload: jsonb("canonical_payload").notNull().default({}),
})

export const proposalEvidence = pgTable("proposal_evidence", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  proposalId: text("proposal_id").notNull(),
  label: text("label").notNull(),
  kind: text("kind").notNull(),
  url: text("url").notNull(),
  description: text("description"),
  sha256: text("sha256"),
  version: integer("version").notNull().default(1),
  license: text("license"),
  visibility: text("visibility").notNull().default("private"),
  verificationStatus: text("verification_status").notNull().default("unverified"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
})

export const proposalReviews = pgTable("proposal_reviews", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  proposalId: text("proposal_id").notNull(),
  outcome: text("outcome").notNull(),
  feedback: text("feedback").notNull(),
  conflictOfInterest: boolean("conflict_of_interest").notNull().default(false),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
})

export const proposalAppeals = pgTable("proposal_appeals", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  proposalId: text("proposal_id").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("received"),
  resolutionNote: text("resolution_note"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  resolvedAt: timestamptz("resolved_at"),
})

export const collaborationInterests = pgTable("collaboration_interests", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  topicId: text("topic_id"),
  interestType: text("interest_type").notNull(),
  message: text("message").notNull(),
  consentToShare: boolean("consent_to_share").notNull().default(false),
  status: text("status").notNull().default("received"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
})

export const researchIdentitySequences = pgTable("research_identity_sequences", {
  year: integer("year").primaryKey(),
  nextNumber: integer("next_number").notNull().default(1),
})

export const adminBootstrapState = pgTable("admin_bootstrap_state", {
  id: integer("id").primaryKey(),
  claimedAt: timestamptz("claimed_at"),
  claimedBy: text("claimed_by"),
})

export const hcuDomains = pgTable("hcu_domains", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().default("system"),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionEs: text("description_es").notNull(),
  descriptionEn: text("description_en").notNull(),
  sortOrder: integer("sort_order").notNull(),
  visibility: text("visibility").notNull().default("public"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
})

export const hcuAtoms = pgTable("hcu_atoms", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().default("system"),
  domainId: text("domain_id").notNull(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionEs: text("description_es").notNull(),
  descriptionEn: text("description_en").notNull(),
  influenceX: real("influence_x").notNull(),
  riskY: real("risk_y").notNull(),
  evidenceZ: real("evidence_z").notNull(),
  tri: text("tri"),
  roleCode: text("role_code"),
  isProvisional: boolean("is_provisional").notNull().default(true),
  isQuarantined: boolean("is_quarantined").notNull().default(false),
  visibility: text("visibility").notNull().default("private"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const hcuHyperedges = pgTable("hcu_hyperedges", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  sourceAtomIds: text("source_atom_ids").array().notNull(),
  targetAtomIds: text("target_atom_ids").array().notNull(),
  weight: real("weight").notNull(),
  sign: smallint("sign").notNull().default(1),
  delayYears: smallint("delay_years").notNull().default(0),
  tqafLevel: text("tqaf_level"),
  evidenceStatus: text("evidence_status").notNull().default("hypothesis"),
  sourceTitle: text("source_title"),
  sourceUrl: text("source_url"),
  visibility: text("visibility").notNull().default("private"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})

export const hcuRuns = pgTable("hcu_runs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  scenario: text("scenario").notNull(),
  seed: integer("seed").notNull(),
  startYear: integer("start_year").notNull(),
  endYear: integer("end_year").notNull(),
  inputHash: text("input_hash").notNull(),
  outputHash: text("output_hash").notNull(),
  modelVersion: text("model_version").notNull(),
  output: jsonb("output").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
})

export const hcuRunReservations = pgTable("hcu_run_reservations", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamptz("expires_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  index("hcu_run_reservations_user_expiry_idx").on(table.userId, table.expiresAt),
])

export const hcuShocks = pgTable("hcu_shocks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  atomId: text("atom_id").notNull(),
  year: integer("year").notNull(),
  intensity: real("intensity").notNull(),
  note: text("note"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
})

export const tqafAssessments = pgTable("tqaf_assessments", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  proposalId: text("proposal_id").notNull(),
  criterionCode: text("criterion_code").notNull(),
  status: text("status").notNull().default("pending"),
  rationale: text("rationale"),
  evidenceUrl: text("evidence_url"),
  reviewerId: text("reviewer_id"),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
})


/**
 * Restricted governance audit ledger. Do not expose this table through public
 * endpoints. Hashes provide tamper evidence, not proof of authorship/truth.
 */
export const lgsAuditEvents = pgTable("lgs_audit_events", {
  sequence: integer("sequence").primaryKey(),
  eventId: text("event_id").notNull(),
  occurredAt: timestamptz("occurred_at").notNull(),
  actorUserId: text("actor_user_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  actorRef: text("actor_ref").notNull(),
  action: text("action").notNull(),
  subjectRef: text("subject_ref").notNull(),
  outcome: text("outcome").notNull(),
  policyVersion: text("policy_version").notNull(),
  metadata: jsonb("metadata").$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  previousHash: text("previous_hash").notNull(),
  eventHash: text("event_hash").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("lgs_audit_events_event_id_uq").on(table.eventId),
  uniqueIndex("lgs_audit_events_event_hash_uq").on(table.eventHash),
  index("lgs_audit_events_occurred_at_idx").on(table.occurredAt),
  index("lgs_audit_events_actor_idx").on(table.actorUserId, table.occurredAt),
])

export const collaborationProjects = pgTable("collaboration_projects", {
  id: text("id").primaryKey(),
  nameEs: text("name_es").notNull(),
  stagingRepo: text("staging_repo").notNull(),
  productionRepo: text("production_repo"),
  reachabilityEs: text("reachability_es").notNull(),
  defaultBranch: text("default_branch").notNull().default("main"),
  externalContributionPaths: text("external_contribution_paths").array().notNull(),
  securityReviewRequired: boolean("security_review_required").notNull().default(true),
  tjgScanRequired: boolean("tjg_scan_required").notNull().default(true),
  status: text("status").$type<"pilot" | "active" | "paused">().notNull().default("pilot"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collaboration_projects_staging_repo_uq").on(table.stagingRepo),
])

export const collaborators = pgTable("collaborators", {
  id: text("id").primaryKey().references(() => user.id, { onDelete: "restrict" }),
  did: text("did").notNull(),
  status: text("status").$type<"active" | "suspended" | "revoked" | "alumni">().notNull().default("active"),
  githubHandle: text("github_handle"),
  githubUserId: text("github_user_id"),
  githubVerificationStatus: text("github_verification_status").$type<"unlinked" | "declared" | "verified">().notNull().default("unlinked"),
  claVersion: text("cla_version"),
  claSha512: text("cla_sha512"),
  claSignedAt: timestamptz("cla_signed_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collaborators_did_uq").on(table.did),
  uniqueIndex("collaborators_github_handle_uq").on(table.githubHandle),
  uniqueIndex("collaborators_github_user_id_uq").on(table.githubUserId),
])

export const collaboratorClaAcceptances = pgTable("collaborator_cla_acceptances", {
  id: text("id").primaryKey(),
  collaboratorId: text("collaborator_id").notNull().references(() => collaborators.id, { onDelete: "restrict" }),
  version: text("version").notNull(),
  sha512: text("sha512").notNull(),
  acceptedAt: timestamptz("accepted_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collaborator_cla_acceptances_id_uq").on(table.id),
  index("collaborator_cla_acceptances_collaborator_idx").on(table.collaboratorId, table.acceptedAt),
])

export const collaborationGrants = pgTable("collaboration_grants", {
  id: text("id").primaryKey(),
  collaboratorId: text("collaborator_id").notNull().references(() => collaborators.id, { onDelete: "restrict" }),
  projectId: text("project_id").notNull().references(() => collaborationProjects.id, { onDelete: "restrict" }),
  role: text("role").$type<"admin" | "project_owner" | "developer" | "reviewer" | "read_only" | "external_cocreator">().notNull(),
  allowedPaths: text("allowed_paths").array().notNull(),
  status: text("status").$type<"active" | "revoked">().notNull().default("active"),
  startsAt: timestamptz("starts_at").notNull().defaultNow(),
  expiresAt: timestamptz("expires_at"),
  grantedBy: text("granted_by").notNull().references(() => user.id, { onDelete: "restrict" }),
  revokedBy: text("revoked_by").references(() => user.id, { onDelete: "restrict" }),
  revocationReason: text("revocation_reason"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  revokedAt: timestamptz("revoked_at"),
}, (table) => [
  index("collaboration_grants_collaborator_idx").on(table.collaboratorId, table.status),
  index("collaboration_grants_project_idx").on(table.projectId, table.status),
])

export const collaborationContributions = pgTable("collaboration_contributions", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => collaborationProjects.id, { onDelete: "restrict" }),
  proposerId: text("proposer_id").notNull().references(() => collaborators.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  requestedPath: text("requested_path").notNull(),
  contributionType: text("contribution_type").$type<"feature" | "fix" | "documentation" | "dataset" | "other">().notNull(),
  requiresDatabaseMigration: boolean("requires_database_migration").notNull().default(false),
  state: text("state").$type<"submitted" | "analysis" | "development" | "review" | "authorization" | "migration" | "closed" | "rejected">().notNull().default("submitted"),
  revision: integer("revision").notNull().default(1),
  externalCode: boolean("external_code").notNull().default(true),
  securityReviewRequired: boolean("security_review_required").notNull().default(true),
  sourceUrl: text("source_url"),
  connectorManifest: jsonb("connector_manifest").$type<{ allowedDomains: string[]; allowedEnvVars?: string[] } | null>(),
  scanStatus: text("scan_status").$type<"pending" | "passed" | "failed">().notNull().default("pending"),
  scanEvidenceSha256: text("scan_evidence_sha256"),
  scanResult: jsonb("scan_result").$type<Record<string, unknown> | null>(),
  stagingPrNumber: integer("staging_pr_number"),
  stagingPrUrl: text("staging_pr_url"),
  baseSha: text("base_sha"),
  headSha: text("head_sha"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  closedAt: timestamptz("closed_at"),
}, (table) => [
  index("collaboration_contributions_project_state_idx").on(table.projectId, table.state),
  index("collaboration_contributions_proposer_idx").on(table.proposerId, table.createdAt),
  uniqueIndex("collaboration_contributions_project_pr_uq").on(table.projectId, table.stagingPrNumber).where(sql`${table.stagingPrNumber} IS NOT NULL`),
])

export const collaborationReviews = pgTable("collaboration_reviews", {
  id: text("id").primaryKey(),
  contributionId: text("contribution_id").notNull().references(() => collaborationContributions.id, { onDelete: "restrict" }),
  reviewerId: text("reviewer_id").notNull().references(() => collaborators.id, { onDelete: "restrict" }),
  kind: text("kind").$type<"security" | "license" | "interface" | "general">().notNull(),
  outcome: text("outcome").$type<"pending" | "approved" | "changes_requested" | "rejected" | "recused">().notNull(),
  feedback: text("feedback").notNull(),
  evidenceUrl: text("evidence_url"),
  evidenceSha256: text("evidence_sha256"),
  conflictOfInterest: boolean("conflict_of_interest").notNull().default(false),
  revision: integer("revision").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collaboration_reviews_revision_reviewer_kind_uq").on(table.contributionId, table.revision, table.kind, table.reviewerId),
  index("collaboration_reviews_contribution_idx").on(table.contributionId, table.createdAt),
])

export const collaborationMigrations = pgTable("collaboration_migrations", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => collaborationProjects.id, { onDelete: "restrict" }),
  contributionId: text("contribution_id").references(() => collaborationContributions.id, { onDelete: "restrict" }),
  contributionRevision: integer("contribution_revision"),
  scanEvidenceSha256: text("scan_evidence_sha256"),
  headSha: text("head_sha"),
  baseSha: text("base_sha"),
  environment: text("environment").$type<"staging" | "production">().notNull(),
  status: text("status").$type<"planned" | "authorized" | "applied" | "verified" | "rolled_back" | "failed">().notNull().default("planned"),
  migrationName: text("migration_name").notNull(),
  sha256: text("sha256").notNull(),
  planDigest: text("plan_digest"),
  rollbackPlan: text("rollback_plan").notNull(),
  requestedBy: text("requested_by").notNull().references(() => user.id, { onDelete: "restrict" }),
  authorizedBy: text("authorized_by").references(() => user.id, { onDelete: "restrict" }),
  appliedBy: text("applied_by").references(() => user.id, { onDelete: "restrict" }),
  stagingMergeSha: text("staging_merge_sha"),
  productionPromotionSha: text("production_promotion_sha"),
  appliedAt: timestamptz("applied_at"),
  verifiedAt: timestamptz("verified_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collaboration_migrations_identity_uq").on(table.projectId, table.environment, table.migrationName, table.sha256).where(sql`${table.status} IN ('planned', 'authorized', 'applied', 'verified')`),
  index("collaboration_migrations_project_status_idx").on(table.projectId, table.status),
])

export const collaborationPromotions = pgTable("collaboration_promotions", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().references(() => collaborationProjects.id, { onDelete: "restrict" }),
  contributionId: text("contribution_id").notNull().references(() => collaborationContributions.id, { onDelete: "restrict" }),
  contributionRevision: integer("contribution_revision").notNull(),
  scanEvidenceSha256: text("scan_evidence_sha256").notNull(),
  headSha: text("head_sha").notNull(),
  baseSha: text("base_sha").notNull(),
  status: text("status").$type<"planned" | "authorized" | "promoted" | "verified" | "rolled_back" | "failed">().notNull().default("planned"),
  sourceSha256: text("source_sha256").notNull(),
  stagingMergeSha: text("staging_merge_sha").notNull(),
  productionSha: text("production_sha"),
  rollbackPlan: text("rollback_plan").notNull(),
  requestedBy: text("requested_by").notNull().references(() => user.id, { onDelete: "restrict" }),
  authorizedBy: text("authorized_by").references(() => user.id, { onDelete: "restrict" }),
  promotedBy: text("promoted_by").references(() => user.id, { onDelete: "restrict" }),
  verifiedBy: text("verified_by").references(() => user.id, { onDelete: "restrict" }),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  promotedAt: timestamptz("promoted_at"),
  verifiedAt: timestamptz("verified_at"),
}, (table) => [
  uniqueIndex("collaboration_promotions_contribution_uq").on(table.contributionId).where(sql`${table.status} IN ('planned', 'authorized', 'promoted')`),
  index("collaboration_promotions_project_status_idx").on(table.projectId, table.status),
])

export const collaborationEvents = pgTable("collaboration_events", {
  id: text("id").primaryKey(),
  projectId: text("project_id").references(() => collaborationProjects.id, { onDelete: "restrict" }),
  streamKey: text("stream_key").notNull(),
  contributionId: text("contribution_id").references(() => collaborationContributions.id, { onDelete: "restrict" }),
  sequence: integer("sequence").notNull(),
  eventId: text("event_id").notNull(),
  occurredAt: timestamptz("occurred_at").notNull(),
  actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "restrict" }),
  actorRef: text("actor_ref").notNull(),
  action: text("action").notNull(),
  subjectRef: text("subject_ref").notNull(),
  outcome: text("outcome").notNull(),
  policyVersion: text("policy_version").notNull(),
  metadata: jsonb("metadata").$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  previousHash: text("previous_hash").notNull(),
  eventHash: text("event_hash").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collaboration_events_stream_sequence_uq").on(table.streamKey, table.sequence),
  uniqueIndex("collaboration_events_event_id_uq").on(table.eventId),
  uniqueIndex("collaboration_events_event_hash_uq").on(table.eventHash),
  index("collaboration_events_project_occurred_idx").on(table.projectId, table.occurredAt),
  index("collaboration_events_contribution_sequence_idx").on(table.contributionId, table.sequence),
])

export const githubWebhookEvents = pgTable("github_webhook_events", {
  deliveryId: text("delivery_id").primaryKey(),
  eventName: text("event_name").notNull(),
  repositoryFullName: text("repository_full_name").notNull(),
  action: text("action").notNull(),
  payloadSha256: text("payload_sha256").notNull(),
  status: text("status").$type<"received" | "processed" | "ignored" | "failed">().notNull().default("received"),
  errorCode: text("error_code"),
  receivedAt: timestamptz("received_at").notNull().defaultNow(),
  processedAt: timestamptz("processed_at"),
}, (table) => [
  index("github_webhook_events_repository_idx").on(table.repositoryFullName, table.receivedAt),
])

export const collaborationOauthStates = pgTable("collaboration_oauth_states", {
  stateHash: text("state_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamptz("expires_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  index("collaboration_oauth_states_expiry_idx").on(table.expiresAt),
])

export const orcidOauthStates = pgTable("orcid_oauth_states", {
  stateHash: text("state_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamptz("expires_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  index("orcid_oauth_states_expiry_idx").on(table.expiresAt),
])

export const orcidConnections = pgTable("orcid_connections", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  orcid: text("orcid").notNull(),
  status: text("status").$type<"active" | "revoked">().notNull().default("active"),
  tokenType: text("token_type").notNull().default("bearer"),
  scope: text("scope").notNull(),
  accessTokenCiphertext: text("access_token_ciphertext"),
  refreshTokenCiphertext: text("refresh_token_ciphertext"),
  accessTokenExpiresAt: timestamptz("access_token_expires_at"),
  encryptionKeyVersion: integer("encryption_key_version").notNull().default(1),
  linkedAt: timestamptz("linked_at").notNull().defaultNow(),
  lastVerifiedAt: timestamptz("last_verified_at"),
  revokedAt: timestamptz("revoked_at"),
  revocationReason: text("revocation_reason"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("orcid_connections_active_user_uq").on(table.userId).where(sql`${table.status} = 'active'`),
  uniqueIndex("orcid_connections_active_orcid_uq").on(table.orcid).where(sql`${table.status} = 'active'`),
  index("orcid_connections_user_created_idx").on(table.userId, table.createdAt),
  index("orcid_connections_status_idx").on(table.status),
])

export const zenodoOauthStates = pgTable("zenodo_oauth_states", {
  stateHash: text("state_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamptz("expires_at").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [index("zenodo_oauth_states_expiry_idx").on(table.expiresAt)])

export const zenodoConnections = pgTable("zenodo_connections", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  status: text("status").$type<"active" | "revoked">().notNull().default("active"),
  scope: text("scope").notNull(),
  accessTokenCiphertext: text("access_token_ciphertext"),
  refreshTokenCiphertext: text("refresh_token_ciphertext"),
  accessTokenExpiresAt: timestamptz("access_token_expires_at"),
  encryptionKeyVersion: integer("encryption_key_version").notNull().default(1),
  linkedAt: timestamptz("linked_at").notNull().defaultNow(),
  revokedAt: timestamptz("revoked_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("zenodo_connections_active_user_uq").on(table.userId).where(sql`${table.status} = 'active'`),
  index("zenodo_connections_user_created_idx").on(table.userId, table.createdAt),
])

/**
 * Trazabilidad de escrituras de obras en ORCID. El `put_code` es la Ãºnica
 * referencia que permite actualizar o eliminar la misma obra sin duplicarla.
 * Nunca contiene tokens.
 */
export const orcidWorkSyncs = pgTable("orcid_work_syncs", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  connectionId: text("connection_id").notNull().references(() => orcidConnections.id, { onDelete: "cascade" }),
  proposalId: text("proposal_id").notNull().references(() => researchProposals.id, { onDelete: "cascade" }),
  orcid: text("orcid").notNull(),
  putCode: text("put_code"),
  status: text("status").notNull().default("pending"),
  visibility: text("visibility"),
  lastHttpStatus: integer("last_http_status"),
  lastError: text("last_error"),
  lastSyncedAt: timestamptz("last_synced_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("orcid_work_syncs_proposal_connection_uq").on(table.proposalId, table.connectionId),
  index("orcid_work_syncs_user_created_idx").on(table.userId, table.createdAt),
  index("orcid_work_syncs_put_code_idx").on(table.putCode),
])

/**
 * Invitaciones para que coautores autoricen su propio ORCID. El token se
 * guarda solo como hash; el enlace en claro se entrega una vez al propietario.
 */
export const orcidCoauthorInvitations = pgTable("orcid_coauthor_invitations", {
  id: text("id").primaryKey(),
  proposalId: text("proposal_id").notNull().references(() => researchProposals.id, { onDelete: "cascade" }),
  ownerUserId: text("owner_user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  displayName: text("display_name"),
  tokenHash: text("token_hash").notNull(),
  status: text("status").notNull().default("pending"),
  orcid: text("orcid"),
  expiresAt: timestamptz("expires_at").notNull(),
  authenticatedAt: timestamptz("authenticated_at"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("orcid_coauthor_invitations_token_uq").on(table.tokenHash),
  index("orcid_coauthor_invitations_proposal_idx").on(table.proposalId, table.createdAt),
  index("orcid_coauthor_invitations_status_idx").on(table.status),
])

/**
 * BitÃ¡cora acotada de operaciones contra la API ORCID para auditorÃ­a y
 * exportaciÃ³n administrativa. No guarda tokens, cÃ³digos ni cuerpos completos.
 */
export const orcidApiEvents = pgTable("orcid_api_events", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  orcid: text("orcid"),
  operation: text("operation").notNull(),
  status: text("status").notNull(),
  httpStatus: integer("http_status"),
  putCode: text("put_code"),
  proposalId: text("proposal_id"),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  index("orcid_api_events_user_created_idx").on(table.userId, table.createdAt),
  index("orcid_api_events_operation_created_idx").on(table.operation, table.createdAt),
])

/**
 * Private encyclopedia content is stored in PostgreSQL, never in the public
 * docs/encyclopedia Git tree. API routes must enforce session + entitlement
 * before selecting the Markdown body.
 */
export const encyclopediaPrivateContent = pgTable("encyclopedia_private_content", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  contentMarkdown: text("content_markdown").notNull(),
  status: text("status").notNull().default("draft"),
  accessTier: text("access_tier").notNull().default("individual"),
  version: integer("version").notNull().default(1),
  sourceUrl: text("source_url"),
  license: text("license").notNull().default("TAMV-PRIVATE-CONTENT-DRAFT"),
  rightsConfirmed: boolean("rights_confirmed").notNull().default(false),
  rightsConfirmedBy: text("rights_confirmed_by").references(() => user.id, { onDelete: "set null" }),
  rightsConfirmedAt: timestamptz("rights_confirmed_at"),
  publishedAt: timestamptz("published_at"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at").notNull().defaultNow(),
}, (table) => [
  index("encyclopedia_private_status_tier_idx").on(table.status, table.accessTier, table.publishedAt),
  index("encyclopedia_private_updated_idx").on(table.updatedAt),
])



export const governanceActionReceipts = pgTable("governance_action_receipts", {
  id: text("id").primaryKey(),
  actionId: text("action_id").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  tenantId: text("tenant_id"),
  principalId: text("principal_id"),
  agentId: text("agent_id"),
  effectClass: text("effect_class").notNull(),
  actionName: text("action_name").notNull(),
  decision: text("decision").notNull(),
  effectState: text("effect_state").notNull(),
  policyDigest: text("policy_digest"),
  decisionDigest: text("decision_digest"),
  receiptDigest: text("receipt_digest").notNull(),
  previousDigest: text("previous_digest").notNull(),
  payloadDigest: text("payload_digest").notNull(),
  evidenceJson: jsonb("evidence_json").notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("governance_action_receipts_idempotency_uq").on(table.idempotencyKey),
  index("governance_action_receipts_action_idx").on(table.actionId, table.createdAt),
  index("governance_action_receipts_created_idx").on(table.createdAt),
])
