-- Historical Drizzle schema snapshot generated from lib/db/schema.ts.
-- IMPORTANT: this file overlaps the immutable 0000 migration and is NOT consumed
-- by pnpm db:bootstrap. Never execute it together with migrations/0000_*.sql.
-- New-database bootstrap uses the canonical, checksum-tracked migration runner
-- (scripts/db-bootstrap.mjs -> scripts/db-migrate.mjs --bootstrap-only).
-- Retained for schema comparison and review only; not a migration or bootstrap input.
-- Generated with drizzle-kit 0.31.11 (export) from lib/db/schema.ts.

CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"password" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "admin_bootstrap_state" (
	"id" integer PRIMARY KEY NOT NULL,
	"claimed_at" timestamp with time zone,
	"claimed_by" text
);
CREATE TABLE "collaboration_interests" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"topic_id" text,
	"interest_type" text NOT NULL,
	"message" text NOT NULL,
	"consent_to_share" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "hcu_atoms" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text DEFAULT 'system' NOT NULL,
	"domain_id" text NOT NULL,
	"name_es" text NOT NULL,
	"name_en" text NOT NULL,
	"description_es" text NOT NULL,
	"description_en" text NOT NULL,
	"influence_x" real NOT NULL,
	"risk_y" real NOT NULL,
	"evidence_z" real NOT NULL,
	"tri" text,
	"role_code" text,
	"is_provisional" boolean DEFAULT true NOT NULL,
	"is_quarantined" boolean DEFAULT false NOT NULL,
	"visibility" text DEFAULT 'private' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "hcu_domains" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text DEFAULT 'system' NOT NULL,
	"name_es" text NOT NULL,
	"name_en" text NOT NULL,
	"description_es" text NOT NULL,
	"description_en" text NOT NULL,
	"sort_order" integer NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "hcu_hyperedges" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"source_atom_ids" text[] NOT NULL,
	"target_atom_ids" text[] NOT NULL,
	"weight" real NOT NULL,
	"sign" smallint DEFAULT 1 NOT NULL,
	"delay_years" smallint DEFAULT 0 NOT NULL,
	"tqaf_level" text,
	"evidence_status" text DEFAULT 'hypothesis' NOT NULL,
	"source_title" text,
	"source_url" text,
	"visibility" text DEFAULT 'private' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "hcu_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"scenario" text NOT NULL,
	"seed" integer NOT NULL,
	"start_year" integer NOT NULL,
	"end_year" integer NOT NULL,
	"input_hash" text NOT NULL,
	"output_hash" text NOT NULL,
	"model_version" text NOT NULL,
	"output" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "hcu_shocks" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"atom_id" text NOT NULL,
	"year" integer NOT NULL,
	"intensity" real NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "proposal_appeals" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"resolution_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
CREATE TABLE "proposal_events" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"action" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"previous_hash" text,
	"event_hash" text,
	"canonical_payload" jsonb DEFAULT '{}'::jsonb NOT NULL
);
CREATE TABLE "proposal_evidence" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"label" text NOT NULL,
	"kind" text NOT NULL,
	"url" text NOT NULL,
	"description" text,
	"sha256" text,
	"version" integer DEFAULT 1 NOT NULL,
	"license" text,
	"visibility" text DEFAULT 'private' NOT NULL,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "proposal_reviews" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"outcome" text NOT NULL,
	"feedback" text NOT NULL,
	"conflict_of_interest" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "research_identity_sequences" (
	"year" integer PRIMARY KEY NOT NULL,
	"next_number" integer DEFAULT 1 NOT NULL
);
CREATE TABLE "research_projects" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text DEFAULT 'system' NOT NULL,
	"slug" text NOT NULL,
	"category" text NOT NULL,
	"title_es" text NOT NULL,
	"title_en" text NOT NULL,
	"subtitle_es" text NOT NULL,
	"subtitle_en" text NOT NULL,
	"description_es" text NOT NULL,
	"description_en" text NOT NULL,
	"maturity" text NOT NULL,
	"limits_es" text NOT NULL,
	"limits_en" text NOT NULL,
	"source_url" text,
	"source_commit" text,
	"license" text,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"visibility" text DEFAULT 'public' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "research_proposals" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"topic_id" text,
	"title" text NOT NULL,
	"abstract" text NOT NULL,
	"proposal_type" text DEFAULT 'article' NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"visibility" text DEFAULT 'private' NOT NULL,
	"share_consent" boolean DEFAULT false NOT NULL,
	"license" text,
	"source_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
CREATE TABLE "research_topics" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"slug" text NOT NULL,
	"area" text NOT NULL,
	"title_es" text NOT NULL,
	"title_en" text NOT NULL,
	"question_es" text NOT NULL,
	"question_en" text NOT NULL,
	"contributors_es" text NOT NULL,
	"contributors_en" text NOT NULL,
	"format_es" text NOT NULL,
	"format_en" text NOT NULL,
	"modes" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "researcher_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"public_name" text NOT NULL,
	"role_code" text,
	"tri" text,
	"orcid" text,
	"isni" text,
	"affiliation" text,
	"research_lines" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"verification_status" text DEFAULT 'declared' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"userId" text NOT NULL
);
CREATE TABLE "tqaf_assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"criterion_code" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"rationale" text,
	"evidence_url" text,
	"reviewer_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" text DEFAULT 'member' NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now(),
	"updatedAt" timestamp with time zone DEFAULT now()
);
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
-- Restricciones que Better Auth y las rutas de la aplicación presuponen.
CREATE UNIQUE INDEX "user_email_uq" ON "user" ("email");
CREATE UNIQUE INDEX "session_token_uq" ON "session" ("token");
CREATE INDEX "session_user_idx" ON "session" ("userId");
CREATE INDEX "account_user_idx" ON "account" ("userId");
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");
