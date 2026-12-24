-- BookPI evidence registry: append-only evidence records.
-- Content integrity is verified in the application; this table prevents ID replacement
-- and rejects UPDATE/DELETE so corrections must be registered under a new evidence ID.
CREATE TABLE IF NOT EXISTS public.bookpi_evidence_records (
  id varchar(200) PRIMARY KEY,
  record jsonb NOT NULL,
  digest char(64) NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bookpi_evidence_record_id_matches CHECK (record->>'id' = id),
  CONSTRAINT bookpi_evidence_record_digest_matches CHECK (record->>'digest' = digest)
);

CREATE INDEX IF NOT EXISTS bookpi_evidence_records_created_idx
  ON public.bookpi_evidence_records (created_at DESC);

CREATE OR REPLACE FUNCTION public.reject_bookpi_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'BookPI evidence records are append-only; register a new evidence ID';
END;
$$;

DROP TRIGGER IF EXISTS bookpi_evidence_records_immutable ON public.bookpi_evidence_records;
CREATE TRIGGER bookpi_evidence_records_immutable
  BEFORE UPDATE OR DELETE ON public.bookpi_evidence_records
  FOR EACH ROW EXECUTE FUNCTION public.reject_bookpi_evidence_mutation();
