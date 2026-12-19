-- 0055: Isabella Native MLOps Governance. No model is activated by this migration.
DO $$ BEGIN
  CREATE TYPE public.isabella_model_status AS ENUM ('DRAFT','STAGING','CANARY','PRODUCTION','DEPRECATED','QUARANTINED','ROLLED_BACK');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.isabella_job_status AS ENUM ('PENDING','LEASED','RUNNING','COMPLETED','FAILED','DEAD_LETTER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.isabella_receipt_type AS ENUM ('INFERENCE','RETRAINING','EVALUATION','ROLLBACK','QUARANTINE_TRIGGER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.isabella_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name varchar(128) NOT NULL CHECK (length(btrim(model_name)) BETWEEN 1 AND 128),
  version varchar(64) NOT NULL CHECK (length(btrim(version)) BETWEEN 1 AND 64),
  framework varchar(64) NOT NULL DEFAULT 'OpenFL-Native',
  weights_sha256 char(64) NOT NULL CHECK (weights_sha256 ~ '^[a-f0-9]{64}$'),
  weights_uri varchar(512) NOT NULL CHECK (length(btrim(weights_uri)) BETWEEN 1 AND 512),
  status public.isabella_model_status NOT NULL DEFAULT 'DRAFT',
  is_active boolean NOT NULL DEFAULT false,
  federation_node_origin varchar(16) NOT NULL DEFAULT 'F1_IDENTIDAD' CHECK (federation_node_origin ~ '^F[1-7](_[A-Z0-9_]+)?$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT isabella_models_name_version_unique UNIQUE (model_name, version)
);
CREATE INDEX IF NOT EXISTS idx_isabella_models_status_active ON public.isabella_models(status,is_active);
CREATE INDEX IF NOT EXISTS idx_isabella_models_sha256 ON public.isabella_models(weights_sha256);
CREATE INDEX IF NOT EXISTS idx_isabella_models_latest_version ON public.isabella_models(model_name,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_isabella_models_one_active_version ON public.isabella_models(model_name) WHERE is_active IS TRUE;

CREATE TABLE IF NOT EXISTS public.isabella_aibom_manifests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.isabella_models(id) ON DELETE RESTRICT,
  spdx_id varchar(256) NOT NULL UNIQUE,
  schema_version varchar(32) NOT NULL DEFAULT '3.0.0-AI',
  manifest_json jsonb NOT NULL CHECK (jsonb_typeof(manifest_json)='object'),
  signed_payload_hash char(64) NOT NULL CHECK (signed_payload_hash ~ '^[a-f0-9]{64}$'),
  ed25519_signature text NOT NULL CHECK (length(ed25519_signature) BETWEEN 80 AND 128),
  signer_public_key_hex char(64) NOT NULL CHECK (signer_public_key_hex ~ '^[a-f0-9]{64}$'),
  federation_node_id varchar(16) NOT NULL DEFAULT 'F4_CONOCIMIENTO',
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_isabella_aibom_model_id ON public.isabella_aibom_manifests(model_id,created_at DESC);

CREATE TABLE IF NOT EXISTS public.isabella_drift_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.isabella_models(id) ON DELETE RESTRICT,
  feature_name varchar(128) NOT NULL,
  ks_statistic double precision NOT NULL CHECK (ks_statistic >= 0 AND ks_statistic <= 1),
  ks_p_value double precision NOT NULL CHECK (ks_p_value >= 0 AND ks_p_value <= 1),
  psi_score double precision NOT NULL CHECK (psi_score >= 0 AND psi_score <= 1000000),
  mmd_distance double precision NOT NULL CHECK (mmd_distance >= 0 AND mmd_distance <= 1000000),
  drift_detected boolean NOT NULL DEFAULT false,
  sample_size_reference integer NOT NULL CHECK (sample_size_reference BETWEEN 2 AND 10000),
  sample_size_current integer NOT NULL CHECK (sample_size_current BETWEEN 2 AND 10000),
  evaluated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_isabella_drift_model_eval ON public.isabella_drift_events(model_id,evaluated_at DESC);
CREATE INDEX IF NOT EXISTS idx_isabella_drift_detected ON public.isabella_drift_events(evaluated_at DESC) WHERE drift_detected IS TRUE;

CREATE TABLE IF NOT EXISTS public.isabella_ml_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type varchar(64) NOT NULL CHECK (job_type IN ('TRAIN','RETRAINING','EVALUATION','DRIFT_CHECK','INFERENCE')),
  model_id uuid REFERENCES public.isabella_models(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload)='object'),
  result jsonb CHECK (result IS NULL OR jsonb_typeof(result)='object'),
  result_sha256 char(64) CHECK (result_sha256 IS NULL OR result_sha256 ~ '^[a-f0-9]{64}$'),
  status public.isabella_job_status NOT NULL DEFAULT 'PENDING',
  lease_owner varchar(128),
  lease_token uuid,
  leased_until timestamptz,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  last_error varchar(2048),
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT isabella_jobs_result_tuple_chk CHECK ((result IS NULL AND result_sha256 IS NULL) OR (result IS NOT NULL AND result_sha256 IS NOT NULL)),
  CONSTRAINT isabella_jobs_lease_tuple_chk CHECK (
    (status='LEASED' AND lease_owner IS NOT NULL AND length(btrim(lease_owner)) BETWEEN 3 AND 128 AND lease_token IS NOT NULL AND leased_until IS NOT NULL)
    OR (status<>'LEASED' AND lease_owner IS NULL AND lease_token IS NULL AND leased_until IS NULL)
  ),
  CONSTRAINT isabella_jobs_completion_chk CHECK (
    (status IN ('COMPLETED','DEAD_LETTER') AND completed_at IS NOT NULL)
    OR (status NOT IN ('COMPLETED','DEAD_LETTER') AND completed_at IS NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_isabella_jobs_queue ON public.isabella_ml_jobs(status,scheduled_at,created_at) WHERE status IN ('PENDING','LEASED');
CREATE INDEX IF NOT EXISTS idx_isabella_jobs_lease ON public.isabella_ml_jobs(leased_until) WHERE status='LEASED';

CREATE TABLE IF NOT EXISTS public.isabella_cryptographic_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_type public.isabella_receipt_type NOT NULL,
  model_id uuid NOT NULL REFERENCES public.isabella_models(id) ON DELETE RESTRICT,
  aibom_manifest_id uuid REFERENCES public.isabella_aibom_manifests(id) ON DELETE RESTRICT,
  input_hash char(64) NOT NULL CHECK (input_hash ~ '^[a-f0-9]{64}$'),
  output_hash char(64) NOT NULL CHECK (output_hash ~ '^[a-f0-9]{64}$'),
  policy_decision jsonb NOT NULL CHECK (jsonb_typeof(policy_decision)='object'),
  hepta_quorum_valid boolean NOT NULL,
  ed25519_signature text NOT NULL CHECK (length(ed25519_signature) BETWEEN 80 AND 128),
  signer_node varchar(16) NOT NULL CHECK (signer_node ~ '^F[1-7](_[A-Z0-9_]+)?$'),
  prev_receipt_hash char(64) NOT NULL CHECK (prev_receipt_hash ~ '^[a-f0-9]{64}$'),
  receipt_hash char(64) NOT NULL UNIQUE CHECK (receipt_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_isabella_receipts_model ON public.isabella_cryptographic_receipts(model_id,created_at DESC,id);

CREATE OR REPLACE FUNCTION public.tamv_isabella_receipts_immutable()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ISABELLA_RECEIPTS_APPEND_ONLY: mutation is forbidden';
END;
$$;
DROP TRIGGER IF EXISTS isabella_receipts_no_update_delete ON public.isabella_cryptographic_receipts;
CREATE TRIGGER isabella_receipts_no_update_delete BEFORE UPDATE OR DELETE ON public.isabella_cryptographic_receipts
FOR EACH ROW EXECUTE FUNCTION public.tamv_isabella_receipts_immutable();
DROP TRIGGER IF EXISTS isabella_receipts_no_truncate ON public.isabella_cryptographic_receipts;
CREATE TRIGGER isabella_receipts_no_truncate BEFORE TRUNCATE ON public.isabella_cryptographic_receipts
FOR EACH STATEMENT EXECUTE FUNCTION public.tamv_isabella_receipts_immutable();

COMMENT ON TABLE public.isabella_models IS 'Versioned Isabella ML artifacts. Lifecycle transitions are governed; migration activates no model.';
COMMENT ON TABLE public.isabella_aibom_manifests IS 'SPDX AI JSON-LD manifests verified against an allowlisted Ed25519 signer before verified_at is set.';
COMMENT ON TABLE public.isabella_drift_events IS 'Per-feature Kolmogorov-Smirnov, PSI and RBF-MMD drift observations.';
COMMENT ON TABLE public.isabella_ml_jobs IS 'Durable MLOps queue with SKIP LOCKED claims, expiring leases, fencing tokens and digest-bound results.';
COMMENT ON TABLE public.isabella_cryptographic_receipts IS 'Append-only, SHA-256-linked operation receipts signed with Ed25519.';
