-- 0054_isabella_mlops_governance.sql
-- Isabella native MLOps governance plane: models, AIBOM manifests, drift events,
-- durable ML jobs and append-only cryptographic receipts.
-- Project: TAMV ONLINE NETWORK · Orgullosamente Realmontenses.
--
-- Adapted from the supplied 0055 draft to the repository's canonical migrations/
-- directory: the next unused sequence after 0053 is 0054. The migrator wraps
-- each migration in its own transaction, so this file intentionally does not
-- contain a top-level BEGIN/COMMIT pair.
--
-- This migration is additive and idempotent. It does not train, promote,
-- authorize, deploy or retain any model by itself.

CREATE TABLE IF NOT EXISTS public.isabella_models (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name       VARCHAR(255) NOT NULL CHECK (length(btrim(model_name)) > 0),
  model_version    VARCHAR(64)  NOT NULL CHECK (length(btrim(model_version)) > 0),
  weights_sha256   CHAR(64)     NOT NULL,
  federation_owner VARCHAR(32)  NOT NULL DEFAULT 'F5_SISTEMAS_COGNITIVOS',
  status           VARCHAR(32)  NOT NULL DEFAULT 'STAGING',
  is_active        BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_isabella_model_version UNIQUE (model_name, model_version),
  CONSTRAINT chk_isabella_models_status
    CHECK (status IN ('STAGING','PRODUCTION','DEPRECATED','ISOLATED')),
  CONSTRAINT chk_isabella_models_weights_hex
    CHECK (weights_sha256 ~ '^[0-9a-f]{64}$'),
  CONSTRAINT chk_isabella_models_active_only_in_production
    CHECK (NOT is_active OR status = 'PRODUCTION'),
  CONSTRAINT chk_isabella_models_federation_owner
    CHECK (federation_owner ~ '^F[1-7]_[A-Z_]+$')
);

CREATE INDEX IF NOT EXISTS idx_isabella_models_status
  ON public.isabella_models (status, is_active);

CREATE UNIQUE INDEX IF NOT EXISTS uq_isabella_models_one_active_per_name
  ON public.isabella_models (model_name) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS public.isabella_aibom_manifests (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id            UUID NOT NULL REFERENCES public.isabella_models(id) ON DELETE CASCADE,
  spdx_id             VARCHAR(512) NOT NULL CHECK (length(btrim(spdx_id)) > 0),
  manifest_json       JSONB        NOT NULL,
  ed25519_signature   TEXT         NOT NULL,
  signed_payload_hash CHAR(64)     NOT NULL,
  signer_key_id       CHAR(64)     NOT NULL,
  verified_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_isabella_aibom_model_payload UNIQUE (model_id, signed_payload_hash),
  CONSTRAINT chk_isabella_aibom_payload_hex CHECK (signed_payload_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT chk_isabella_aibom_keyid_hex   CHECK (signer_key_id ~ '^[0-9a-f]{64}$'),
  CONSTRAINT chk_isabella_aibom_signature_nonempty CHECK (length(btrim(ed25519_signature)) > 0),
  CONSTRAINT chk_isabella_aibom_json_object CHECK (jsonb_typeof(manifest_json) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_isabella_aibom_model
  ON public.isabella_aibom_manifests (model_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_isabella_aibom_spdx_id
  ON public.isabella_aibom_manifests (spdx_id);

CREATE TABLE IF NOT EXISTS public.isabella_drift_events (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id       UUID NOT NULL REFERENCES public.isabella_models(id),
  ks_statistic   DOUBLE PRECISION NOT NULL,
  ks_p_value     DOUBLE PRECISION NOT NULL,
  psi_score      DOUBLE PRECISION NOT NULL,
  mmd_distance   DOUBLE PRECISION NOT NULL,
  drift_detected BOOLEAN NOT NULL DEFAULT FALSE,
  status         VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN',
  sample_size    INTEGER NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_isabella_drift_ks CHECK (ks_statistic >= 0 AND ks_statistic <= 1),
  CONSTRAINT chk_isabella_drift_ksp CHECK (ks_p_value >= 0 AND ks_p_value <= 1),
  CONSTRAINT chk_isabella_drift_psi CHECK (psi_score >= 0),
  CONSTRAINT chk_isabella_drift_mmd CHECK (mmd_distance >= 0),
  CONSTRAINT chk_isabella_drift_sample CHECK (sample_size > 0),
  CONSTRAINT chk_isabella_drift_status CHECK (status IN ('OK','CRITICAL','UNKNOWN'))
);

CREATE INDEX IF NOT EXISTS idx_isabella_drift_created
  ON public.isabella_drift_events (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_isabella_drift_model_created
  ON public.isabella_drift_events (model_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.isabella_ml_jobs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type         VARCHAR(32) NOT NULL,
  model_id         UUID REFERENCES public.isabella_models(id) ON DELETE SET NULL,
  payload          JSONB       NOT NULL DEFAULT '{}'::jsonb,
  status           VARCHAR(16) NOT NULL DEFAULT 'QUEUED',
  priority         INTEGER     NOT NULL DEFAULT 100,
  attempts         INTEGER     NOT NULL DEFAULT 0,
  max_attempts     INTEGER     NOT NULL DEFAULT 5,
  lease_owner      VARCHAR(128),
  lease_expires_at TIMESTAMPTZ,
  locked_at        TIMESTAMPTZ,
  available_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  idempotency_key  VARCHAR(255),
  last_error       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at     TIMESTAMPTZ,
  CONSTRAINT chk_isabella_jobs_type
    CHECK (job_type IN ('RETRAIN','EVALUATE','AIBOM_ISSUE','ROLLBACK')),
  CONSTRAINT chk_isabella_jobs_status
    CHECK (status IN ('QUEUED','LEASED','SUCCEEDED','FAILED','DEAD')),
  CONSTRAINT chk_isabella_jobs_attempts CHECK (attempts >= 0 AND max_attempts > 0 AND attempts <= max_attempts),
  CONSTRAINT chk_isabella_jobs_lease_consistency
    CHECK (status <> 'LEASED' OR (lease_owner IS NOT NULL AND lease_expires_at IS NOT NULL)),
  CONSTRAINT chk_isabella_jobs_payload_object CHECK (jsonb_typeof(payload) = 'object')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_isabella_jobs_idempotency
  ON public.isabella_ml_jobs (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_isabella_jobs_dequeue
  ON public.isabella_ml_jobs (priority, available_at) WHERE status = 'QUEUED';
CREATE INDEX IF NOT EXISTS idx_isabella_jobs_lease_reclaim
  ON public.isabella_ml_jobs (lease_expires_at) WHERE status = 'LEASED';

CREATE TABLE IF NOT EXISTS public.isabella_cryptographic_receipts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id              UUID NOT NULL REFERENCES public.isabella_models(id) ON DELETE RESTRICT,
  operation_type        VARCHAR(64) NOT NULL,
  crown_verdict         VARCHAR(32) NOT NULL,
  allow_equation_passed BOOLEAN     NOT NULL,
  allow_factors         JSONB       NOT NULL DEFAULT '{}'::jsonb,
  msr_transaction_id    VARCHAR(255) NOT NULL,
  receipt_hash          CHAR(64)    NOT NULL,
  receipt_signature     TEXT        NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_isabella_receipts_operation
    CHECK (operation_type IN ('INFERENCE','RETRAINING','ROLLBACK','PROMOTE_PRODUCTION','AIBOM_REGISTER')),
  CONSTRAINT chk_isabella_receipts_verdict CHECK (crown_verdict IN ('ALLOW','DENY')),
  CONSTRAINT chk_isabella_receipts_consistency
    CHECK ((crown_verdict = 'ALLOW') = allow_equation_passed),
  CONSTRAINT chk_isabella_receipts_hash_hex CHECK (receipt_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT chk_isabella_receipts_signature_nonempty CHECK (length(btrim(receipt_signature)) > 0),
  CONSTRAINT chk_isabella_receipts_msr_nonempty CHECK (length(btrim(msr_transaction_id)) > 0),
  CONSTRAINT chk_isabella_receipts_factors_object CHECK (jsonb_typeof(allow_factors) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_isabella_receipts_model_created
  ON public.isabella_cryptographic_receipts (model_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_isabella_receipts_msr
  ON public.isabella_cryptographic_receipts (msr_transaction_id);

CREATE OR REPLACE FUNCTION public.isabella_receipts_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'isabella_cryptographic_receipts es append-only (% bloqueado)', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_isabella_receipts_append_only ON public.isabella_cryptographic_receipts;
CREATE TRIGGER trg_isabella_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.isabella_cryptographic_receipts
  FOR EACH ROW EXECUTE FUNCTION public.isabella_receipts_append_only();

DROP TRIGGER IF EXISTS trg_isabella_receipts_append_only_truncate ON public.isabella_cryptographic_receipts;
CREATE TRIGGER trg_isabella_receipts_append_only_truncate
  BEFORE TRUNCATE ON public.isabella_cryptographic_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.isabella_receipts_append_only();

COMMENT ON TABLE public.isabella_models IS
  'Isabella MLOps model lifecycle registry; separate from legacy isabella_ml_models binary-classifier registry.';
COMMENT ON TABLE public.isabella_cryptographic_receipts IS
  'Append-only governance receipts for Isabella MLOps operations; database trigger blocks UPDATE, DELETE and TRUNCATE. Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.';
