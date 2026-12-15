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

COMMIT;
