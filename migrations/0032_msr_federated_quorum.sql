-- MSR-F v2 quorum metadata. Additive successor: 0030 is already in use by community membership.
-- This migration intentionally does not alter legacy MSR tables: the federated vote/receipt
-- tables were not present in the existing schema. Certificate signatures remain verified by
-- application code; PostgreSQL constraints provide persistence/uniqueness, not cryptographic proof.

CREATE TABLE IF NOT EXISTS public.msr_v2_federations (
  federation_id smallint PRIMARY KEY CHECK (federation_id > 0),
  name text NOT NULL UNIQUE,
  require_quorum boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

INSERT INTO public.msr_v2_federations (federation_id, name)
SELECT federation_id, 'F' || federation_id FROM generate_series(1, 7) AS federation_id
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.msr_v2_epochs (
  federation_id smallint NOT NULL REFERENCES public.msr_v2_federations(federation_id),
  epoch bigint NOT NULL CHECK (epoch >= 0),
  quorum integer NOT NULL CHECK (quorum >= 1),
  allowed_algs text[] NOT NULL DEFAULT ARRAY['ed25519']::text[],
  prev_epoch_cert_sha256 text,
  sealed boolean NOT NULL DEFAULT false,
  activated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (federation_id, epoch),
  CHECK (cardinality(allowed_algs) > 0),
  CHECK (allowed_algs <@ ARRAY['ed25519']::text[])
);

CREATE TABLE IF NOT EXISTS public.msr_v2_validators (
  federation_id smallint NOT NULL,
  epoch bigint NOT NULL,
  validator_id text NOT NULL CHECK (length(validator_id) BETWEEN 1 AND 128),
  alg text NOT NULL CHECK (alg = 'ed25519'),
  public_key bytea NOT NULL CHECK (octet_length(public_key) = 32),
  PRIMARY KEY (federation_id, epoch, validator_id),
  FOREIGN KEY (federation_id, epoch)
    REFERENCES public.msr_v2_epochs(federation_id, epoch) ON DELETE RESTRICT
);

CREATE OR REPLACE FUNCTION public.msr_v2_seal_epoch()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  validator_count integer;
  invalid_algorithm boolean;
BEGIN
  IF OLD.sealed OR NOT NEW.sealed OR
     NEW.federation_id <> OLD.federation_id OR NEW.epoch <> OLD.epoch OR
     NEW.quorum <> OLD.quorum OR NEW.allowed_algs <> OLD.allowed_algs OR
     NEW.prev_epoch_cert_sha256 IS DISTINCT FROM OLD.prev_epoch_cert_sha256 OR
     NEW.activated_at <> OLD.activated_at THEN
    RAISE EXCEPTION 'msr_v2: an epoch can only transition once from unsealed to sealed';
  END IF;

  SELECT count(*)::integer, coalesce(bool_or(NOT (v.alg = ANY (NEW.allowed_algs))), false)
    INTO validator_count, invalid_algorithm
    FROM public.msr_v2_validators v
   WHERE v.federation_id = NEW.federation_id AND v.epoch = NEW.epoch;

  IF validator_count < 1 OR NEW.quorum > validator_count OR NEW.quorum * 2 <= validator_count THEN
    RAISE EXCEPTION 'msr_v2: epoch requires a valid strict-majority quorum';
  END IF;
  IF invalid_algorithm THEN
    RAISE EXCEPTION 'msr_v2: validator algorithm is not allowed by epoch';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_epochs_seal ON public.msr_v2_epochs;
CREATE TRIGGER msr_v2_epochs_seal
BEFORE UPDATE ON public.msr_v2_epochs
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_seal_epoch();

CREATE OR REPLACE FUNCTION public.msr_v2_validator_epoch_open()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  is_sealed boolean;
  algorithms text[];
BEGIN
  SELECT e.sealed, e.allowed_algs INTO is_sealed, algorithms
    FROM public.msr_v2_epochs e
   WHERE e.federation_id = NEW.federation_id AND e.epoch = NEW.epoch
   FOR UPDATE OF e;
  IF is_sealed THEN
    RAISE EXCEPTION 'msr_v2: validators cannot be added to a sealed epoch';
  END IF;
  IF NOT (NEW.alg = ANY (algorithms)) THEN
    RAISE EXCEPTION 'msr_v2: validator algorithm is not allowed by epoch';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_validators_epoch_open ON public.msr_v2_validators;
CREATE TRIGGER msr_v2_validators_epoch_open
BEFORE INSERT ON public.msr_v2_validators
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_validator_epoch_open();

CREATE OR REPLACE FUNCTION public.msr_v2_forbid_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'msr_v2: % is forbidden for append-only table %', TG_OP, TG_TABLE_NAME;
END;
$$;

CREATE OR REPLACE FUNCTION public.msr_v2_vote_only_in_sealed_epoch()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  epoch_sealed boolean;
  algorithms text[];
BEGIN
  SELECT e.sealed, e.allowed_algs INTO epoch_sealed, algorithms
    FROM public.msr_v2_epochs e
   WHERE e.federation_id = NEW.federation_id AND e.epoch = NEW.epoch;
  IF epoch_sealed IS DISTINCT FROM true OR NOT (NEW.alg = ANY (algorithms)) THEN
    RAISE EXCEPTION 'msr_v2: votes require a sealed epoch and an allowed algorithm';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.msr_v2_votes (
  federation_id smallint NOT NULL,
  epoch bigint NOT NULL,
  parent_hash text NOT NULL CHECK (parent_hash = 'genesis' OR parent_hash ~ '^[0-9a-f]{64}$'),
  slot smallint NOT NULL CHECK (slot >= 0),
  validator_id text NOT NULL,
  child_hash text NOT NULL CHECK (child_hash ~ '^[0-9a-f]{64}$'),
  alg text NOT NULL CHECK (alg = 'ed25519'),
  signature bytea NOT NULL CHECK (octet_length(signature) = 64),
  hlc_p bigint NOT NULL CHECK (hlc_p >= 0),
  hlc_l integer NOT NULL CHECK (hlc_l >= 0),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (federation_id, epoch, parent_hash, slot, validator_id),
  FOREIGN KEY (federation_id, epoch, validator_id)
    REFERENCES public.msr_v2_validators(federation_id, epoch, validator_id) ON DELETE RESTRICT
);
DROP TRIGGER IF EXISTS msr_v2_votes_sealed_epoch ON public.msr_v2_votes;
CREATE TRIGGER msr_v2_votes_sealed_epoch
BEFORE INSERT ON public.msr_v2_votes
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_vote_only_in_sealed_epoch();

CREATE TABLE IF NOT EXISTS public.msr_v2_quorum_certs (
  federation_id smallint NOT NULL,
  epoch bigint NOT NULL,
  parent_hash text NOT NULL CHECK (parent_hash = 'genesis' OR parent_hash ~ '^[0-9a-f]{64}$'),
  slot smallint NOT NULL CHECK (slot >= 0),
  child_hash text NOT NULL CHECK (child_hash ~ '^[0-9a-f]{64}$'),
  lane text NOT NULL CHECK (lane IN ('strong_k1', 'eventual_kn')),
  signers text[] NOT NULL CHECK (cardinality(signers) >= 1),
  signatures jsonb NOT NULL CHECK (jsonb_typeof(signatures) = 'array'),
  cert_sha256 text NOT NULL UNIQUE CHECK (cert_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (federation_id, epoch, parent_hash, slot),
  FOREIGN KEY (federation_id, epoch)
    REFERENCES public.msr_v2_epochs(federation_id, epoch) ON DELETE RESTRICT,
  CHECK (lane <> 'strong_k1' OR slot = 0),
  UNIQUE (cert_sha256, federation_id, epoch, parent_hash, child_hash, lane, slot)
);

CREATE OR REPLACE FUNCTION public.msr_v2_validate_certificate_votes()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  configured_quorum integer;
  validator_count integer;
  matching_votes integer;
  distinct_signers integer;
BEGIN
  SELECT e.quorum, count(v.validator_id)::integer
    INTO configured_quorum, validator_count
    FROM public.msr_v2_epochs e
    LEFT JOIN public.msr_v2_validators v
      ON v.federation_id = e.federation_id AND v.epoch = e.epoch
   WHERE e.federation_id = NEW.federation_id AND e.epoch = NEW.epoch AND e.sealed
   GROUP BY e.quorum;
  IF configured_quorum IS NULL OR configured_quorum * 2 <= validator_count THEN
    RAISE EXCEPTION 'msr_v2: certificate epoch is absent, unsealed, or has invalid quorum';
  END IF;

  SELECT count(DISTINCT value)::integer INTO distinct_signers FROM unnest(NEW.signers) AS s(value);
  IF distinct_signers <> cardinality(NEW.signers) OR cardinality(NEW.signers) < configured_quorum OR
     jsonb_typeof(NEW.signatures) <> 'array' OR jsonb_array_length(NEW.signatures) <> cardinality(NEW.signers) THEN
    RAISE EXCEPTION 'msr_v2: certificate signer set is malformed or below quorum';
  END IF;

  SELECT count(DISTINCT vote.validator_id)::integer INTO matching_votes
    FROM public.msr_v2_votes vote
   WHERE vote.federation_id = NEW.federation_id AND vote.epoch = NEW.epoch
     AND vote.parent_hash = NEW.parent_hash AND vote.slot = NEW.slot
     AND vote.child_hash = NEW.child_hash AND vote.validator_id = ANY (NEW.signers);
  IF matching_votes <> cardinality(NEW.signers) THEN
    RAISE EXCEPTION 'msr_v2: certificate signers do not match persisted locked votes';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS msr_v2_certs_validate_votes ON public.msr_v2_quorum_certs;
CREATE TRIGGER msr_v2_certs_validate_votes
BEFORE INSERT ON public.msr_v2_quorum_certs
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_validate_certificate_votes();

ALTER TABLE public.msr_v2_epochs
  DROP CONSTRAINT IF EXISTS msr_v2_epochs_prev_cert_fk;
ALTER TABLE public.msr_v2_epochs
  ADD CONSTRAINT msr_v2_epochs_prev_cert_fk
  FOREIGN KEY (prev_epoch_cert_sha256) REFERENCES public.msr_v2_quorum_certs(cert_sha256) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.msr_v2_receipt_edges (
  federation_id smallint NOT NULL,
  epoch bigint NOT NULL,
  parent_hash text NOT NULL,
  child_hash text NOT NULL CHECK (child_hash ~ '^[0-9a-f]{64}$'),
  slot smallint NOT NULL CHECK (slot >= 0),
  lane text NOT NULL CHECK (lane IN ('strong_k1', 'eventual_kn')),
  cert_sha256 text NOT NULL,
  checkpoint_id text,
  proof_hash text CHECK (proof_hash IS NULL OR proof_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (federation_id, child_hash),
  FOREIGN KEY (cert_sha256, federation_id, epoch, parent_hash, child_hash, lane, slot)
    REFERENCES public.msr_v2_quorum_certs(cert_sha256, federation_id, epoch, parent_hash, child_hash, lane, slot)
    ON DELETE RESTRICT,
  CHECK (lane <> 'strong_k1' OR slot = 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_msr_v2_strong_single_child
  ON public.msr_v2_receipt_edges (federation_id, epoch, parent_hash) WHERE lane = 'strong_k1';
CREATE INDEX IF NOT EXISTS idx_msr_v2_edges_parent
  ON public.msr_v2_receipt_edges (federation_id, epoch, parent_hash);

CREATE TABLE IF NOT EXISTS public.msr_v2_nonce_log (
  federation_id smallint NOT NULL REFERENCES public.msr_v2_federations(federation_id),
  node_id text NOT NULL CHECK (length(node_id) BETWEEN 1 AND 128),
  nonce_hash text NOT NULL CHECK (nonce_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (federation_id, node_id, nonce_hash)
);
CREATE INDEX IF NOT EXISTS idx_msr_v2_nonce_expiry ON public.msr_v2_nonce_log (expires_at);

CREATE TABLE IF NOT EXISTS public.msr_v2_hwm_attestations (
  federation_id smallint NOT NULL REFERENCES public.msr_v2_federations(federation_id),
  attester_id text NOT NULL CHECK (length(attester_id) BETWEEN 1 AND 128),
  epoch bigint NOT NULL CHECK (epoch >= 0),
  height bigint NOT NULL CHECK (height >= 0),
  head_cert_sha256 text NOT NULL CHECK (head_cert_sha256 ~ '^[0-9a-f]{64}$'),
  signature bytea NOT NULL CHECK (octet_length(signature) = 64),
  observed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (federation_id, attester_id, epoch, height)
);

DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['msr_v2_votes', 'msr_v2_quorum_certs', 'msr_v2_receipt_edges', 'msr_v2_hwm_attestations'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', table_name || '_append_only', table_name);
    EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.msr_v2_forbid_mutation()', table_name || '_append_only', table_name);
  END LOOP;
  DROP TRIGGER IF EXISTS msr_v2_epochs_append_only ON public.msr_v2_epochs;
  CREATE TRIGGER msr_v2_epochs_append_only
    BEFORE DELETE ON public.msr_v2_epochs
    FOR EACH ROW EXECUTE FUNCTION public.msr_v2_forbid_mutation();
  DROP TRIGGER IF EXISTS msr_v2_validators_append_only ON public.msr_v2_validators;
  CREATE TRIGGER msr_v2_validators_append_only
    BEFORE UPDATE OR DELETE ON public.msr_v2_validators
    FOR EACH ROW EXECUTE FUNCTION public.msr_v2_forbid_mutation();
END;
$$;
