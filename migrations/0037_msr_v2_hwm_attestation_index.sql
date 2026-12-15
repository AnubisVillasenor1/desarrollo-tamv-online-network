-- Index for persisted peer-watermark assessment.
-- The query is scoped to one federation/epoch and orders by height and attester.
BEGIN;
CREATE INDEX IF NOT EXISTS idx_msr_v2_hwm_attestations_epoch_height
  ON public.msr_v2_hwm_attestations (federation_id, epoch, height DESC, attester_id);
COMMIT;
