-- MSR v2 receipts evaluated by the trusted policy registry can be issued in
-- AUTHORIZED (policy ALLOW), REJECTED (policy DENY) or MANUAL_REVIEW state.
-- Migration 0013 created the original CHECK without AUTHORIZED.
ALTER TABLE public.msr_receipts
  DROP CONSTRAINT IF EXISTS msr_receipts_evidence_state_check;

ALTER TABLE public.msr_receipts
  ADD CONSTRAINT msr_receipts_evidence_state_check
  CHECK (evidence_state IN ('AUTHORIZED', 'MANUAL_REVIEW', 'COMMITTED', 'FINALIZED', 'REJECTED'));
