-- TOIP 0.2 provenance log: append-only PostgreSQL substitute for the reference SQLite store.
-- Record integrity (record_hash, hash chain, Ed25519 signatures, Merkle root) is verified in
-- the application; the triggers below reject UPDATE/DELETE/TRUNCATE so corrections require
-- a new log and database-level tampering remains detectable by integrity().
CREATE TABLE IF NOT EXISTS public.toip_issuers (
  key_id char(32) PRIMARY KEY CHECK (key_id ~ '^[a-f0-9]{32}$'),
  issuer_id text NOT NULL CHECK (length(issuer_id) BETWEEN 1 AND 200),
  public_key text NOT NULL CHECK (length(public_key) BETWEEN 40 AND 64),
  status text NOT NULL DEFAULT 'SELF_REGISTERED'
    CHECK (status IN ('SELF_REGISTERED', 'ACCREDITED', 'LOG_OPERATOR')),
  registered_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT toip_issuers_public_key_unique UNIQUE (public_key)
);

CREATE TABLE IF NOT EXISTS public.toip_log (
  seq bigint PRIMARY KEY CHECK (seq >= 1),
  record_id text NOT NULL UNIQUE CHECK (length(record_id) BETWEEN 1 AND 200),
  record_hash char(64) NOT NULL CHECK (record_hash ~ '^[a-f0-9]{64}$'),
  prev_entry_hash char(64) NOT NULL CHECK (prev_entry_hash ~ '^[a-f0-9]{64}$'),
  entry_hash char(64) NOT NULL CHECK (entry_hash ~ '^[a-f0-9]{64}$'),
  rtype text NOT NULL CHECK (rtype IN ('DOCUMENT', 'CLAIMSET', 'EVALUATION')),
  content_sha256 char(64) CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[a-f0-9]{64}$'),
  record_json text NOT NULL CHECK (length(record_json) BETWEEN 1 AND 1048576),
  content bytea CHECK (content IS NULL OR octet_length(content) <= 5242880),
  appended_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_toip_log_content_sha256
  ON public.toip_log (content_sha256)
  WHERE content_sha256 IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.toip_checkpoints (
  tree_size bigint NOT NULL CHECK (tree_size >= 0),
  root_hash char(64) NOT NULL CHECK (root_hash ~ '^[a-f0-9]{64}$'),
  checkpoint_json jsonb NOT NULL CHECK (jsonb_typeof(checkpoint_json) = 'object'),
  anchored boolean NOT NULL DEFAULT false,
  anchor_receipt jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tree_size, root_hash),
  CONSTRAINT toip_checkpoint_payload_matches CHECK (
    (checkpoint_json->'payload'->>'tree_size')::bigint = tree_size
    AND checkpoint_json->'payload'->>'root_hash' = root_hash
  ),
  CONSTRAINT toip_checkpoint_anchor_receipt_consistent CHECK (
    (anchored AND anchor_receipt IS NOT NULL) OR (NOT anchored AND anchor_receipt IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_toip_checkpoints_created_at
  ON public.toip_checkpoints (created_at DESC);

CREATE OR REPLACE FUNCTION public.reject_toip_append_only_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'TOIP records are append-only; % is not allowed', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS toip_log_no_update_delete ON public.toip_log;
CREATE TRIGGER toip_log_no_update_delete
  BEFORE UPDATE OR DELETE ON public.toip_log
  FOR EACH ROW EXECUTE FUNCTION public.reject_toip_append_only_mutation();

DROP TRIGGER IF EXISTS toip_log_no_truncate ON public.toip_log;
CREATE TRIGGER toip_log_no_truncate
  BEFORE TRUNCATE ON public.toip_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_toip_append_only_mutation();

DROP TRIGGER IF EXISTS toip_checkpoints_no_update_delete ON public.toip_checkpoints;
CREATE TRIGGER toip_checkpoints_no_update_delete
  BEFORE UPDATE OR DELETE ON public.toip_checkpoints
  FOR EACH ROW EXECUTE FUNCTION public.reject_toip_append_only_mutation();

DROP TRIGGER IF EXISTS toip_checkpoints_no_truncate ON public.toip_checkpoints;
CREATE TRIGGER toip_checkpoints_no_truncate
  BEFORE TRUNCATE ON public.toip_checkpoints
  FOR EACH STATEMENT EXECUTE FUNCTION public.reject_toip_append_only_mutation();

-- Issuer identity and public key are immutable; only accreditation status may change.
CREATE OR REPLACE FUNCTION public.guard_toip_issuer_identity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.key_id <> OLD.key_id
     OR NEW.issuer_id <> OLD.issuer_id
     OR NEW.public_key <> OLD.public_key
     OR NEW.registered_at <> OLD.registered_at THEN
    RAISE EXCEPTION 'TOIP issuer identity and public key are immutable';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS toip_issuers_guard_identity ON public.toip_issuers;
CREATE TRIGGER toip_issuers_guard_identity
  BEFORE UPDATE ON public.toip_issuers
  FOR EACH ROW EXECUTE FUNCTION public.guard_toip_issuer_identity();

COMMENT ON TABLE public.toip_log IS
  'TOIP 0.2 append-only provenance log. Integrity is verified by lib/toip/postgres-store.ts integrity().';
COMMENT ON TABLE public.toip_checkpoints IS
  'Signed TOIP log checkpoints. Anchoring here is a local append-only journal, not an external timestamp.';
