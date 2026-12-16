-- Idempotent source-event binding for cross-ledger outbox delivery.
-- The source key is part of BookPI meta and therefore part of the canonical event hash.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookpi_events_source_event_id
  ON public.bookpi_events ((meta->>'source_event_id'))
  WHERE meta ? 'source_event_id';

CREATE OR REPLACE FUNCTION public.bookpi_validate_source_event_id()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.meta ? 'source_event_id' AND (
    jsonb_typeof(NEW.meta->'source_event_id') <> 'string' OR
    length(btrim(NEW.meta->>'source_event_id')) = 0 OR
    length(NEW.meta->>'source_event_id') > 256
  ) THEN
    RAISE EXCEPTION 'BOOKPI_SOURCE_EVENT_ID_INVALID';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bookpi_validate_source_event_id ON public.bookpi_events;
CREATE TRIGGER bookpi_validate_source_event_id
BEFORE INSERT OR UPDATE OF meta ON public.bookpi_events
FOR EACH ROW EXECUTE FUNCTION public.bookpi_validate_source_event_id();

COMMIT;
