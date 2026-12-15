-- Persist the exact receipt body signed by validators.
-- Historical certificate rows remain NULL because their HLC node is not stored
-- in the old vote schema; runtime replay can still validate an exact request
-- against cert_sha256, but every new certificate must retain its canonical body.
BEGIN;

ALTER TABLE public.msr_v2_quorum_certs
  ADD COLUMN IF NOT EXISTS certificate_body jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.msr_v2_quorum_certs'::regclass
       AND conname = 'msr_v2_quorum_certs_body_object_check'
  ) THEN
    ALTER TABLE public.msr_v2_quorum_certs
      ADD CONSTRAINT msr_v2_quorum_certs_body_object_check
      CHECK (
        certificate_body IS NULL
        OR jsonb_typeof(certificate_body) = 'object'
      );
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.msr_v2_certificate_body_required()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.certificate_body IS NULL OR jsonb_typeof(NEW.certificate_body) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'msr_v2: new quorum certificates must persist their exact signed body';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_certificate_body_required ON public.msr_v2_quorum_certs;
CREATE TRIGGER msr_v2_certificate_body_required
BEFORE INSERT ON public.msr_v2_quorum_certs
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_certificate_body_required();

COMMIT;
