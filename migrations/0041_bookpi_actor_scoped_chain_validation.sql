-- Explicit actor-scoped BookPI validation.
-- RLS is an additional boundary, not the only row filter: PostgreSQL superusers
-- bypass row security, even when FORCE ROW LEVEL SECURITY is enabled. The sink
-- therefore needs a predicate tied to the same transaction-local actor identity.
BEGIN;

CREATE OR REPLACE FUNCTION public.bookpi_validate_actor_chain(
  expected_actor_id text,
  expected_integrity_seed text
)
RETURNS TABLE(valid boolean, checked_events bigint)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  configured_actor text := current_setting('app.actor_id', true);
  prior text := repeat('0', 64);
  event_row record;
  failures integer := 0;
  total bigint := 0;
BEGIN
  IF expected_actor_id IS NULL OR length(btrim(expected_actor_id)) NOT BETWEEN 1 AND 256 THEN
    RAISE EXCEPTION 'BOOKPI: expected actor id must contain 1..256 characters';
  END IF;
  IF configured_actor IS DISTINCT FROM expected_actor_id THEN
    RAISE EXCEPTION 'BOOKPI: actor validation must match transaction-local app.actor_id';
  END IF;
  IF expected_integrity_seed IS NULL OR length(expected_integrity_seed) < 32 THEN
    RAISE EXCEPTION 'BOOKPI: integrity secret must be supplied externally';
  END IF;

  FOR event_row IN
    SELECT sequence, prev_hash, hash, integrity, canonical
      FROM public.bookpi_events
     WHERE actor_id = expected_actor_id
     ORDER BY sequence ASC
  LOOP
    total := total + 1;
    IF event_row.canonical IS NULL OR
       event_row.prev_hash IS DISTINCT FROM prior OR
       event_row.hash IS NULL OR
       encode(digest(event_row.canonical, 'sha256'), 'hex') IS DISTINCT FROM event_row.hash THEN
      failures := failures + 1;
    END IF;
    IF event_row.hash IS NULL OR event_row.integrity IS NULL OR
       encode(digest(expected_integrity_seed || ':' || event_row.hash, 'sha3-512'), 'hex') IS DISTINCT FROM event_row.integrity THEN
      failures := failures + 1;
    END IF;
    prior := coalesce(event_row.hash, '');
  END LOOP;

  RETURN QUERY SELECT (failures = 0), total;
END;
$$;

COMMIT;
