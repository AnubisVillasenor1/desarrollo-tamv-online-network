-- Durable hand-off from MSR-F transactions to the independent BookPI ledger.
-- The outbox payload is immutable; only delivery state and retry metadata may change.
-- Delivery is at-least-once. The BookPI sink must deduplicate using event_id.

BEGIN;

CREATE TABLE IF NOT EXISTS public.msr_v2_bookpi_outbox (
  event_id text PRIMARY KEY CHECK (length(event_id) BETWEEN 1 AND 256),
  event_type text NOT NULL CHECK (event_type IN ('MSR_F_CERTIFIED', 'MSR_F_HWM_ADVANCED')),
  federation_id smallint NOT NULL CHECK (federation_id BETWEEN 1 AND 7),
  epoch bigint NOT NULL CHECK (epoch >= 0),
  aggregate_sha256 text NOT NULL CHECK (aggregate_sha256 ~ '^[0-9a-f]{64}$'),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'dispatched', 'dead_letter')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  lease_owner text,
  lease_expires_at timestamptz,
  last_error text CHECK (last_error IS NULL OR length(last_error) <= 1024),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  delivered_at timestamptz,
  CHECK ((status = 'processing') = (lease_owner IS NOT NULL AND lease_expires_at IS NOT NULL)),
  CHECK ((status = 'dispatched') = (delivered_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_msr_v2_bookpi_outbox_pending
  ON public.msr_v2_bookpi_outbox (available_at, created_at, event_id)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_msr_v2_bookpi_outbox_expired_lease
  ON public.msr_v2_bookpi_outbox (lease_expires_at, created_at, event_id)
  WHERE status = 'processing';
CREATE INDEX IF NOT EXISTS idx_msr_v2_bookpi_outbox_dead_letter
  ON public.msr_v2_bookpi_outbox (created_at, event_id)
  WHERE status = 'dead_letter';

CREATE OR REPLACE FUNCTION public.msr_v2_bookpi_outbox_immutable_payload()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF ROW(
    NEW.event_id, NEW.event_type, NEW.federation_id, NEW.epoch,
    NEW.aggregate_sha256, NEW.payload, NEW.payload_sha256, NEW.created_at
  ) IS DISTINCT FROM ROW(
    OLD.event_id, OLD.event_type, OLD.federation_id, OLD.epoch,
    OLD.aggregate_sha256, OLD.payload, OLD.payload_sha256, OLD.created_at
  ) THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: immutable event payload cannot be changed';
  END IF;
  IF OLD.status = 'dispatched' AND NEW.status <> 'dispatched' THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: dispatched event cannot be reopened';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_bookpi_outbox_immutable_payload
  ON public.msr_v2_bookpi_outbox;
CREATE TRIGGER msr_v2_bookpi_outbox_immutable_payload
BEFORE UPDATE ON public.msr_v2_bookpi_outbox
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_bookpi_outbox_immutable_payload();

CREATE OR REPLACE FUNCTION public.msr_v2_bookpi_outbox_no_delete()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'msr_v2_bookpi_outbox: deletion is forbidden';
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_bookpi_outbox_no_delete
  ON public.msr_v2_bookpi_outbox;
CREATE TRIGGER msr_v2_bookpi_outbox_no_delete
BEFORE DELETE ON public.msr_v2_bookpi_outbox
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_bookpi_outbox_no_delete();


-- Claim a bounded batch atomically. SKIP LOCKED allows multiple workers without
-- double-leasing the same event; expired leases are eligible for redelivery.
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

  RETURN QUERY
  WITH candidates AS (
    SELECT event_id
      FROM public.msr_v2_bookpi_outbox
     WHERE (status = 'pending' AND available_at <= clock_timestamp())
        OR (status = 'processing' AND lease_expires_at <= clock_timestamp())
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
-- Acknowledgement is conditional on the active lease owner. A stale worker
-- cannot complete an event after its lease has expired and been reclaimed.
CREATE OR REPLACE FUNCTION public.msr_v2_bookpi_outbox_ack(
  p_event_id text,
  p_lease_owner text
)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  affected integer;
BEGIN
  UPDATE public.msr_v2_bookpi_outbox
     SET status = 'dispatched',
         delivered_at = clock_timestamp(),
         lease_owner = NULL,
         lease_expires_at = NULL,
         last_error = NULL
   WHERE event_id = p_event_id
     AND status = 'processing'
     AND lease_owner = p_lease_owner
     AND lease_expires_at > clock_timestamp();
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected = 1;
END;
$$;
-- Failed deliveries retry with caller-bounded delay; after 12 leases the event
-- moves to dead_letter and requires an explicit operator repair.
CREATE OR REPLACE FUNCTION public.msr_v2_bookpi_outbox_fail(
  p_event_id text,
  p_lease_owner text,
  p_error text,
  p_retry_delay_seconds integer DEFAULT 30
)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  next_status text;
BEGIN
  IF p_retry_delay_seconds IS NULL OR p_retry_delay_seconds NOT BETWEEN 1 AND 3600 THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: retry delay must be between 1 and 3600 seconds';
  END IF;

  UPDATE public.msr_v2_bookpi_outbox
     SET status = CASE WHEN attempts >= 12 THEN 'dead_letter' ELSE 'pending' END,
         available_at = CASE WHEN attempts >= 12
                             THEN available_at
                             ELSE clock_timestamp() + make_interval(secs => p_retry_delay_seconds)
                        END,
         lease_owner = NULL,
         lease_expires_at = NULL,
         last_error = left(coalesce(p_error, 'BookPI delivery failed'), 1024)
   WHERE event_id = p_event_id
     AND status = 'processing'
     AND lease_owner = p_lease_owner
     AND lease_expires_at > clock_timestamp()
  RETURNING status INTO next_status;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'msr_v2_bookpi_outbox: lease not found, expired, or owned by another worker';
  END IF;
  RETURN next_status;
END;
$$;
COMMIT;
