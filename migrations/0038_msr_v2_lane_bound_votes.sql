-- Make MSR-F lane semantics executable at the vote layer.
-- strong_k1: one validator vote per (federation, epoch, parent, slot).
-- eventual_kn: competing child votes can coexist and remain independently auditable.
-- Historical rows are preserved and assigned strong_k1 as the conservative legacy lane.
BEGIN;

ALTER TABLE public.msr_v2_votes
  ADD COLUMN IF NOT EXISTS lane text NOT NULL DEFAULT 'strong_k1';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.msr_v2_votes'::regclass
       AND conname = 'msr_v2_votes_lane_check'
  ) THEN
    ALTER TABLE public.msr_v2_votes
      ADD CONSTRAINT msr_v2_votes_lane_check
      CHECK (lane IN ('strong_k1', 'eventual_kn'));
  END IF;
END
$$;

ALTER TABLE public.msr_v2_votes
  DROP CONSTRAINT IF EXISTS msr_v2_votes_pkey;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.msr_v2_votes'::regclass
       AND conname = 'msr_v2_votes_pkey'
  ) THEN
    ALTER TABLE public.msr_v2_votes
      ADD CONSTRAINT msr_v2_votes_pkey
      PRIMARY KEY (federation_id, epoch, parent_hash, slot, validator_id, child_hash, lane);
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_msr_v2_strong_validator_single_vote
  ON public.msr_v2_votes (federation_id, epoch, parent_hash, slot, validator_id)
  WHERE lane = 'strong_k1';

CREATE INDEX IF NOT EXISTS idx_msr_v2_votes_child_lane
  ON public.msr_v2_votes (federation_id, epoch, parent_hash, slot, lane, child_hash);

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
     AND vote.child_hash = NEW.child_hash AND vote.lane = NEW.lane
     AND vote.validator_id = ANY (NEW.signers);
  IF matching_votes <> cardinality(NEW.signers) THEN
    RAISE EXCEPTION 'msr_v2: certificate signers do not match persisted lane-bound votes';
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
