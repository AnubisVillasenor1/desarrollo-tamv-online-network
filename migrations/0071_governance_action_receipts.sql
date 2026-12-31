-- Governance action receipts / evidence ledger (0071).
-- Stores decision/effect receipts for high-impact actions with idempotency.
-- No raw PII payloads; only IDs, digests, decision/effect state and metadata.

CREATE TABLE IF NOT EXISTS public.governance_action_receipts (
  id text PRIMARY KEY,
  action_id text NOT NULL,
  idempotency_key text NOT NULL,
  tenant_id text,
  principal_id text,
  agent_id text,
  effect_class text NOT NULL,
  action_name text NOT NULL,
  decision text NOT NULL,
  effect_state text NOT NULL,
  policy_digest text,
  decision_digest text,
  receipt_digest text NOT NULL,
  previous_digest text NOT NULL,
  payload_digest text NOT NULL,
  evidence_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS governance_action_receipts_idempotency_uq
  ON public.governance_action_receipts (idempotency_key);
CREATE INDEX IF NOT EXISTS governance_action_receipts_action_idx
  ON public.governance_action_receipts (action_id, created_at DESC);
CREATE INDEX IF NOT EXISTS governance_action_receipts_created_idx
  ON public.governance_action_receipts (created_at DESC);
