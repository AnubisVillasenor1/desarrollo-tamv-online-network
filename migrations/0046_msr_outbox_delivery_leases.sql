-- MSR v2 outbox delivery leases and bounded failure diagnostics.
-- This enables safe recovery after a worker crash; it does not configure a sink.
ALTER TABLE public.msr_outbox
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_error_code varchar(64);

CREATE INDEX IF NOT EXISTS idx_msr_outbox_stale_claims
  ON public.msr_outbox (claimed_at, id)
  WHERE status = 'processing';
