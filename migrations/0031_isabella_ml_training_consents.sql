-- Server-verifiable consent grants for Isabella ML training.
-- Grants must be provisioned by a trusted, audited administrative workflow; no public API writes this table.
CREATE TABLE IF NOT EXISTS public.isabella_ml_training_consents (
  consent_ref varchar(256) PRIMARY KEY CHECK (length(btrim(consent_ref)) BETWEEN 3 AND 256),
  territory_id varchar(128) NOT NULL CHECK (length(btrim(territory_id)) BETWEEN 3 AND 128),
  dataset_id varchar(128) NOT NULL CHECK (length(btrim(dataset_id)) BETWEEN 3 AND 128),
  dataset_sha256 varchar(64) NOT NULL CHECK (dataset_sha256 ~ '^[a-f0-9]{64}$'),
  purpose varchar(32) NOT NULL CHECK (purpose = 'model_training'),
  status varchar(16) NOT NULL CHECK (status IN ('granted', 'withdrawn', 'revoked')),
  consent_evidence_sha256 varchar(64) NOT NULL CHECK (consent_evidence_sha256 ~ '^[a-f0-9]{64}$'),
  verified_by varchar(180) NOT NULL CHECK (length(btrim(verified_by)) BETWEEN 3 AND 180),
  granted_at timestamptz NOT NULL,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT isabella_ml_consent_expiry_ck CHECK (expires_at IS NULL OR expires_at > granted_at),
  CONSTRAINT isabella_ml_consent_revocation_ck CHECK (
    (status = 'granted' AND revoked_at IS NULL)
    OR (status IN ('withdrawn', 'revoked') AND revoked_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS isabella_ml_training_consent_scope_idx
  ON public.isabella_ml_training_consents (territory_id, dataset_id, dataset_sha256, purpose, status);

COMMENT ON TABLE public.isabella_ml_training_consents IS
  'Server-verified consent grants bound to the exact dataset hash, territory, dataset ID, and model-training purpose. Client requests cannot create grants.';
COMMENT ON COLUMN public.isabella_ml_training_consents.consent_evidence_sha256 IS
  'SHA-256 of the externally retained consent evidence artifact; the artifact itself is not stored in this table.';
