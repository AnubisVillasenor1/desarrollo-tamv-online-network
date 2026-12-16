-- Harden BookPI outbox state consistency and bound crash-loop retries.
-- The lease counter used to reach dead_letter only when a worker explicitly
-- called fail(); a worker that crashed after leasing could be reclaimed forever.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'public.msr_v2_bookpi_outbox'::regclass
       AND conname = 'msr_v2_bookpi_outbox_lease_tuple_check'
  ) THEN
    ALTER TABLE public.msr_v2_bookpi_outbox
      ADD CONSTRAINT msr_v2_bookpi_outbox_lease_tuple_check
      CHECK (
        (
          status = 'processing'
          AND lease_owner IS NOT NULL
          AND length(btrim(lease_owner)) BETWEEN 1 AND 128
          AND lease_expires_at IS NOT NULL
        )
        OR
        (
          status <> 'processing'
          AND lease_owner IS NULL
          AND lease_expires_at IS NULL
        )
      );
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.msr_v2_bookpi_outbox_lease(
  p_lease_owner text,
  p_batch_size integer DEFAULT 25,
  p_lease_seconds integer DEFAULT 90
)
RETURNS SETOF public.msr_v2_bookpi_outbox
LANGUAGE plpgsql
AS $$
BEGIN
  IF p_lease_owner IS NULL OR length(btrim(p_lease_owner)) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: lease owner must contain 1..128 characters';
  END IF;
  IF p_batch_size IS NULL OR p_batch_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: batch size must be between 1 and 100';
  END IF;
  IF p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 5 AND 3600 THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: lease duration must be between 5 and 3600 seconds';
  END IF;

  -- A worker may terminate after leasing without ever invoking the failure
  -- endpoint. Reclaim attempts 1..11; the next expired lease at attempt 12 is
  -- terminalized here so a crash loop cannot cause unbounded redelivery.
  UPDATE public.msr_v2_bookpi_outbox
     SET status = 'dead_letter',
         lease_owner = NULL,
         lease_expires_at = NULL,
         last_error = 'Lease expired after maximum delivery attempts; operator review required'
   WHERE status = 'processing'
     AND lease_expires_at <= clock_timestamp()
     AND attempts >= 12;

  RETURN QUERY
  WITH candidates AS (
    SELECT event_id
      FROM public.msr_v2_bookpi_outbox
     WHERE (status = 'pending' AND available_at <= clock_timestamp())
        OR (status = 'processing'
            AND lease_expires_at <= clock_timestamp()
            AND attempts < 12)
     ORDER BY available_at ASC, created_at ASC, event_id ASC
     LIMIT p_batch_size
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.msr_v2_bookpi_outbox AS outbox
     SET status = 'processing',
         attempts = outbox.attempts + 1,
         lease_owner = p_lease_owner,
         lease_expires_at = clock_timestamp() + make_interval(secs => p_lease_seconds),
         last_error = NULL
    FROM candidates
   WHERE outbox.event_id = candidates.event_id
  RETURNING outbox.*;
END;
$$;

COMMIT;
