-- Complete actor-scoped BookPI integrity validation.
-- A matching hash alone is insufficient: verify the sequence is gap-free and
-- that the signed canonical JSON describes the same row stored in PostgreSQL.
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
  prior_hash text := repeat('0', 64);
  prior_sequence bigint := 0;
  canonical_document jsonb;
  expected_timestamp text;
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
    SELECT id, type, sequence, prev_hash, timestamp, actor_id, payload,
           schema_version, meta, header, hash, integrity, canonical
      FROM public.bookpi_events
     WHERE actor_id = expected_actor_id
     ORDER BY sequence ASC
  LOOP
    total := total + 1;

    IF event_row.sequence IS NULL OR event_row.sequence <> prior_sequence + 1 THEN
      failures := failures + 1;
    END IF;

    IF event_row.canonical IS NULL OR length(event_row.canonical) = 0 THEN
      failures := failures + 1;
    ELSE
      BEGIN
        canonical_document := event_row.canonical::jsonb;
        expected_timestamp := to_char(
          event_row.timestamp AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        );

        IF jsonb_typeof(canonical_document) IS DISTINCT FROM 'object' OR
           canonical_document->>'id' IS DISTINCT FROM event_row.id OR
           canonical_document->>'type' IS DISTINCT FROM event_row.type OR
           canonical_document->>'sequence' IS DISTINCT FROM event_row.sequence::text OR
           canonical_document->>'prevHash' IS DISTINCT FROM event_row.prev_hash OR
           canonical_document->>'timestamp' IS DISTINCT FROM expected_timestamp OR
           canonical_document->>'actorId' IS DISTINCT FROM event_row.actor_id OR
           canonical_document->'header' IS DISTINCT FROM event_row.header OR
           canonical_document->'payload' IS DISTINCT FROM event_row.payload OR
           canonical_document->>'schemaVersion' IS DISTINCT FROM event_row.schema_version OR
           canonical_document->'meta' IS DISTINCT FROM event_row.meta THEN
          failures := failures + 1;
        END IF;
      EXCEPTION WHEN others THEN
        -- Malformed JSON/casts must fail closed without exposing payloads.
        failures := failures + 1;
      END;
    END IF;

    IF event_row.prev_hash IS DISTINCT FROM prior_hash OR
       event_row.hash IS NULL OR
       encode(digest(event_row.canonical, 'sha256'), 'hex') IS DISTINCT FROM event_row.hash THEN
      failures := failures + 1;
    END IF;

    IF event_row.hash IS NULL OR event_row.integrity IS NULL OR
       encode(digest(expected_integrity_seed || ':' || event_row.hash, 'sha3-512'), 'hex') IS DISTINCT FROM event_row.integrity THEN
      failures := failures + 1;
    END IF;

    prior_hash := coalesce(event_row.hash, '');
    prior_sequence := coalesce(event_row.sequence, prior_sequence);
  END LOOP;

  RETURN QUERY SELECT (failures = 0), total;
END;
$$;

COMMIT;
