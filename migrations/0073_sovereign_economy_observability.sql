-- TAMV Sovereign Economy & Observability persistence (0073).
-- Additive and idempotent. Amounts are integer minor units kept in numeric(24,0)
-- so they map cleanly to BigInt. No PII, secrets or raw payloads are stored.

CREATE TABLE IF NOT EXISTS public.tamv_economy_ledger_entries (
  id text PRIMARY KEY,
  source text NOT NULL CHECK (source IN ('stripe', 'bookpi', 'crown', 'manual', 'api')),
  external_id text NOT NULL CHECK (char_length(external_id) BETWEEN 1 AND 200),
  line_id text NOT NULL CHECK (line_id ~ '^[a-z][a-z0-9_.-]{1,62}$'),
  model text NOT NULL CHECK (model IN (
    'subscription', 'usage', 'license', 'service', 'membership', 'sponsorship',
    'donation', 'partnership', 'marketplace', 'investment', 'grant'
  )),
  units integer NOT NULL CHECK (units > 0),
  unit_price_minor numeric(24,0) NOT NULL CHECK (unit_price_minor >= 0),
  total_minor numeric(24,0) NOT NULL CHECK (total_minor >= 0),
  tamv_minor numeric(24,0) NOT NULL CHECK (tamv_minor >= 0),
  creator_minor numeric(24,0) NOT NULL CHECK (creator_minor >= 0),
  restricted_minor numeric(24,0) NOT NULL DEFAULT 0 CHECK (restricted_minor >= 0),
  cost_minor numeric(24,0) NOT NULL DEFAULT 0 CHECK (cost_minor >= 0),
  payment_fee_minor numeric(24,0) NOT NULL DEFAULT 0 CHECK (payment_fee_minor >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  status text NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'reconciled', 'refunded', 'void')),
  occurred_at timestamptz NOT NULL,
  bookpi_evidence_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tamv_economy_ledger_entries_source_external_uq UNIQUE (source, external_id),
  CONSTRAINT tamv_economy_ledger_split_math_chk CHECK (
    (restricted_minor > 0 AND tamv_minor = 0 AND creator_minor = 0 AND total_minor = restricted_minor)
    OR (restricted_minor = 0 AND tamv_minor + creator_minor = total_minor)
  )
);

CREATE INDEX IF NOT EXISTS tamv_economy_ledger_entries_occurred_idx
  ON public.tamv_economy_ledger_entries (occurred_at DESC);
CREATE INDEX IF NOT EXISTS tamv_economy_ledger_entries_line_occurred_idx
  ON public.tamv_economy_ledger_entries (line_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS tamv_economy_ledger_entries_status_idx
  ON public.tamv_economy_ledger_entries (status, currency, occurred_at DESC);

CREATE TABLE IF NOT EXISTS public.tamv_economy_fixed_costs (
  id text PRIMARY KEY,
  period_month date NOT NULL CHECK (EXTRACT(DAY FROM period_month) = 1),
  line_id text CHECK (line_id IS NULL OR line_id ~ '^[a-z][a-z0-9_.-]{1,62}$'),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 200),
  amount_minor numeric(24,0) NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tamv_economy_fixed_costs_period_idx
  ON public.tamv_economy_fixed_costs (period_month, currency);

CREATE TABLE IF NOT EXISTS public.tamv_observability_metrics (
  id bigserial PRIMARY KEY,
  name text NOT NULL CHECK (name ~ '^[a-z][a-z0-9_.-]{1,62}$'),
  value double precision NOT NULL CHECK (
    value = value AND value <> 'Infinity'::double precision AND value <> '-Infinity'::double precision
  ),
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tamv_observability_metrics_recorded_idx
  ON public.tamv_observability_metrics (recorded_at DESC);
CREATE INDEX IF NOT EXISTS tamv_observability_metrics_name_recorded_idx
  ON public.tamv_observability_metrics (name, recorded_at DESC);
