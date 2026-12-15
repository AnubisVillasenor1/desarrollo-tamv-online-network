-- MSR-F v2 anti-rollback hardening.
-- 0029 and 0030 are already assigned to unrelated production-history migrations;
-- this additive migration extends the existing 0032 schema without renumbering history.
-- Cryptographic signatures are verified by the application against the sealed epoch's
-- registered Ed25519 key. PostgreSQL enforces monotonic state and append-only evidence.

BEGIN;

CREATE TABLE IF NOT EXISTS public.msr_v2_hwm_heads (
  federation_id smallint NOT NULL REFERENCES public.msr_v2_federations(federation_id) ON DELETE RESTRICT,
  validator_id text NOT NULL CHECK (length(validator_id) BETWEEN 1 AND 128),
  epoch bigint NOT NULL CHECK (epoch >= 0),
  height bigint NOT NULL CHECK (height >= 0),
  head_cert_sha256 text NOT NULL CHECK (head_cert_sha256 ~ '^[0-9a-f]{64}$'),
  state_hash text NOT NULL CHECK (state_hash ~ '^[0-9a-f]{64}$'),
  signature bytea NOT NULL CHECK (octet_length(signature) = 64),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (federation_id, validator_id)
);

CREATE OR REPLACE FUNCTION public.msr_v2_hwm_head_monotonic()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.federation_id <> OLD.federation_id OR NEW.validator_id <> OLD.validator_id THEN
      RAISE EXCEPTION 'msr_v2: HWM identity is immutable';
    END IF;
    IF (NEW.epoch, NEW.height) < (OLD.epoch, OLD.height) THEN
      RAISE EXCEPTION 'msr_v2: HWM rollback rejected (N5)';
    END IF;
    IF (NEW.epoch, NEW.height) = (OLD.epoch, OLD.height) AND
       (NEW.head_cert_sha256, NEW.state_hash, NEW.signature) IS DISTINCT FROM
       (OLD.head_cert_sha256, OLD.state_hash, OLD.signature) THEN
      RAISE EXCEPTION 'msr_v2: conflicting HWM at the same height rejected (N5)';
    END IF;
    IF (NEW.epoch, NEW.height) > (OLD.epoch, OLD.height) THEN
      NEW.updated_at := clock_timestamp();
    ELSE
      NEW.updated_at := OLD.updated_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_hwm_heads_monotonic ON public.msr_v2_hwm_heads;
CREATE TRIGGER msr_v2_hwm_heads_monotonic
BEFORE UPDATE ON public.msr_v2_hwm_heads
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_hwm_head_monotonic();

CREATE OR REPLACE FUNCTION public.msr_v2_hwm_heads_no_delete()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'msr_v2: HWM head deletion is forbidden (anti-rollback evidence)';
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_hwm_heads_append_only_delete ON public.msr_v2_hwm_heads;
CREATE TRIGGER msr_v2_hwm_heads_append_only_delete
BEFORE DELETE ON public.msr_v2_hwm_heads
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_hwm_heads_no_delete();

CREATE INDEX IF NOT EXISTS idx_msr_v2_hwm_heads_height
  ON public.msr_v2_hwm_heads (federation_id, epoch DESC, height DESC);

COMMIT;
