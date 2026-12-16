-- Main-runtime BookPI sink, compatible with services/isabella/src/bookpi.
-- Each actor has an independent hash-chain sequence under RLS; the globally unique
-- sequence constraint from the legacy table is replaced by (actor_id, sequence).
-- Outbox source_event_id is globally deduplicated across retries and workers.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SEQUENCE IF NOT EXISTS public.bookpi_events_sequence_seq;

CREATE TABLE IF NOT EXISTS public.bookpi_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  sequence bigint NOT NULL DEFAULT nextval('public.bookpi_events_sequence_seq'),
  prev_hash text NOT NULL,
  timestamp timestamptz NOT NULL,
  actor_id text,
  payload jsonb NOT NULL,
  schema_version text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  header jsonb NOT NULL,
  hash text NOT NULL,
  integrity text NOT NULL,
  canonical text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bookpi_events
  ADD COLUMN IF NOT EXISTS id text,
  ADD COLUMN IF NOT EXISTS type text,
  ADD COLUMN IF NOT EXISTS sequence bigint,
  ADD COLUMN IF NOT EXISTS prev_hash text,
  ADD COLUMN IF NOT EXISTS timestamp timestamptz,
  ADD COLUMN IF NOT EXISTS actor_id text,
  ADD COLUMN IF NOT EXISTS payload jsonb,
  ADD COLUMN IF NOT EXISTS schema_version text,
  ADD COLUMN IF NOT EXISTS meta jsonb DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS header jsonb,
  ADD COLUMN IF NOT EXISTS hash text,
  ADD COLUMN IF NOT EXISTS integrity text,
  ADD COLUMN IF NOT EXISTS canonical text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

ALTER TABLE public.bookpi_events
  ALTER COLUMN sequence SET DEFAULT nextval('public.bookpi_events_sequence_seq'::regclass),
  ALTER COLUMN meta SET DEFAULT '{}'::jsonb;

ALTER SEQUENCE public.bookpi_events_sequence_seq
  OWNED BY public.bookpi_events.sequence;

-- The canonical Isabella BookPI adapter allocates sequence within the actor's
-- RLS-visible chain. A global UNIQUE(sequence) constraint made multiple actor
-- chains collide even though each actor had an independent predecessor.
DO $$
DECLARE constraint_row record;
BEGIN
  FOR constraint_row IN
    SELECT conname
      FROM pg_constraint
     WHERE conrelid = 'public.bookpi_events'::regclass
       AND contype = 'u'
       AND array_length(conkey, 1) = 1
       AND conkey[1] = (
         SELECT attnum FROM pg_attribute
          WHERE attrelid = 'public.bookpi_events'::regclass
            AND attname = 'sequence' AND NOT attisdropped
       )
  LOOP
    EXECUTE format('ALTER TABLE public.bookpi_events DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookpi_events_actor_sequence
  ON public.bookpi_events (actor_id, sequence);
CREATE INDEX IF NOT EXISTS idx_bookpi_events_actor_timestamp
  ON public.bookpi_events (actor_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_bookpi_events_actor_type
  ON public.bookpi_events (actor_id, type);
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookpi_events_source_event_id
  ON public.bookpi_events ((meta->>'source_event_id'))
  WHERE meta ? 'source_event_id';

CREATE OR REPLACE FUNCTION public.bookpi_require_canonical_on_insert()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.canonical IS NULL OR length(NEW.canonical) = 0 THEN
    RAISE EXCEPTION 'BOOKPI: canonical event core is mandatory for new events';
  END IF;
  IF NEW.actor_id IS NULL OR length(btrim(NEW.actor_id)) = 0 THEN
    RAISE EXCEPTION 'BOOKPI: actor_id is mandatory for new events';
  END IF;
  IF NEW.meta IS NULL OR jsonb_typeof(NEW.meta) <> 'object' THEN
    RAISE EXCEPTION 'BOOKPI: event metadata must be a JSON object';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bookpi_require_canonical ON public.bookpi_events;
CREATE TRIGGER trg_bookpi_require_canonical
BEFORE INSERT ON public.bookpi_events
FOR EACH ROW EXECUTE FUNCTION public.bookpi_require_canonical_on_insert();

CREATE OR REPLACE FUNCTION public.bookpi_reject_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'BOOKPI: append-only event records cannot be mutated';
END;
$$;

DROP TRIGGER IF EXISTS trg_bookpi_no_update_delete ON public.bookpi_events;
CREATE TRIGGER trg_bookpi_no_update_delete
BEFORE UPDATE OR DELETE ON public.bookpi_events
FOR EACH ROW EXECUTE FUNCTION public.bookpi_reject_mutation();

DROP TRIGGER IF EXISTS trg_bookpi_no_truncate ON public.bookpi_events;
CREATE TRIGGER trg_bookpi_no_truncate
BEFORE TRUNCATE ON public.bookpi_events
FOR EACH STATEMENT EXECUTE FUNCTION public.bookpi_reject_mutation();

ALTER TABLE public.bookpi_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookpi_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bookpi_actor_read ON public.bookpi_events;
DROP POLICY IF EXISTS bookpi_actor_append ON public.bookpi_events;
CREATE POLICY bookpi_actor_read ON public.bookpi_events
  FOR SELECT USING (actor_id = current_setting('app.actor_id', true));
CREATE POLICY bookpi_actor_append ON public.bookpi_events
  FOR INSERT WITH CHECK (actor_id = current_setting('app.actor_id', true));

REVOKE UPDATE, DELETE, TRUNCATE ON public.bookpi_events FROM PUBLIC;

-- Integrity verification runs under the caller's actor RLS context.
CREATE OR REPLACE FUNCTION public.bookpi_validate_chain(expected_integrity_seed text)
RETURNS TABLE(valid boolean, checked_events bigint)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  prior text := repeat('0', 64);
  event_row record;
  failures integer := 0;
  total bigint := 0;
BEGIN
  IF expected_integrity_seed IS NULL OR length(expected_integrity_seed) < 32 THEN
    RAISE EXCEPTION 'BOOKPI: integrity secret must be supplied externally';
  END IF;

  FOR event_row IN
    SELECT sequence, prev_hash, hash, integrity, canonical
      FROM public.bookpi_events
     ORDER BY sequence ASC
  LOOP
    total := total + 1;
    IF event_row.canonical IS NULL OR event_row.prev_hash <> prior OR
       encode(digest(event_row.canonical, 'sha256'), 'hex') <> event_row.hash THEN
      failures := failures + 1;
    END IF;
    IF encode(digest(expected_integrity_seed || ':' || event_row.hash, 'sha3-512'), 'hex') <> event_row.integrity THEN
      failures := failures + 1;
    END IF;
    prior := event_row.hash;
  END LOOP;

  RETURN QUERY SELECT (failures = 0), total;
END;
$$;

COMMIT;
