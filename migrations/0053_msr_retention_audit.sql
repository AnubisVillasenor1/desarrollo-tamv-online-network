-- MSR v2 operational retention with auditable apply runs.
-- This migration adds the audit trail and supporting indexes; it does not
-- schedule or enable deletion. Deletion is opt-in through
-- scripts/msr-retention.mjs --apply with an explicit retention window.
CREATE TABLE IF NOT EXISTS public.msr_retention_runs (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  actor varchar(128) NOT NULL CHECK (length(btrim(actor)) > 0),
  idempotency_cutoff timestamptz NOT NULL,
  outbox_cutoff timestamptz NOT NULL,
  receipts_cutoff timestamptz,
  idempotency_candidates bigint NOT NULL DEFAULT 0 CHECK (idempotency_candidates >= 0),
  outbox_candidates bigint NOT NULL DEFAULT 0 CHECK (outbox_candidates >= 0),
  receipt_candidates bigint NOT NULL DEFAULT 0 CHECK (receipt_candidates >= 0),
  idempotency_deleted bigint NOT NULL DEFAULT 0 CHECK (idempotency_deleted >= 0),
  outbox_deleted bigint NOT NULL DEFAULT 0 CHECK (outbox_deleted >= 0),
  receipts_deleted bigint NOT NULL DEFAULT 0 CHECK (receipts_deleted >= 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT msr_retention_runs_deleted_within_candidates_ck CHECK (
    idempotency_deleted <= idempotency_candidates
    AND outbox_deleted <= outbox_candidates
    AND receipts_deleted <= receipt_candidates
  )
);

CREATE INDEX IF NOT EXISTS idx_msr_retention_runs_started_at
  ON public.msr_retention_runs (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_msr_idempotency_completed_updated
  ON public.msr_idempotency_keys (updated_at)
  WHERE status = 'completed';

CREATE INDEX IF NOT EXISTS idx_msr_outbox_dispatched_at
  ON public.msr_outbox (dispatched_at)
  WHERE status = 'dispatched';

CREATE INDEX IF NOT EXISTS idx_msr_receipts_created_at
  ON public.msr_receipts (created_at);
