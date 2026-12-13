-- TAMV membership price ladder (USD tiers beside the legacy MXN plans).
--
-- Relaxing and additive. Existing rows are preserved: every legacy row receives
-- amount_minor = amount_mxn * 100 and billing_interval = 'month'. No data is deleted.
-- The old inline CHECK constraints only allowed ('individual','business'), MXN 229/699
-- and currency 'mxn'; they are replaced by named constraints that still pin the legacy
-- plans to their exact prices. A database created from the 0000 bootstrap may not have
-- the old constraints, hence DROP CONSTRAINT IF EXISTS.

ALTER TABLE public.membership_subscriptions
  DROP CONSTRAINT IF EXISTS membership_subscriptions_plan_id_check,
  DROP CONSTRAINT IF EXISTS membership_subscriptions_amount_mxn_check,
  DROP CONSTRAINT IF EXISTS membership_subscriptions_currency_check;

ALTER TABLE public.membership_subscriptions
  ALTER COLUMN amount_mxn DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS amount_minor integer,
  ADD COLUMN IF NOT EXISTS billing_interval text NOT NULL DEFAULT 'month';

UPDATE public.membership_subscriptions
   SET amount_minor = amount_mxn * 100
 WHERE amount_minor IS NULL AND amount_mxn IS NOT NULL;

ALTER TABLE public.membership_subscriptions
  ALTER COLUMN amount_minor SET NOT NULL;

ALTER TABLE public.membership_subscriptions
  DROP CONSTRAINT IF EXISTS membership_plan_known,
  DROP CONSTRAINT IF EXISTS membership_currency_known,
  DROP CONSTRAINT IF EXISTS membership_interval_known,
  DROP CONSTRAINT IF EXISTS membership_amount_consistent;

ALTER TABLE public.membership_subscriptions
  ADD CONSTRAINT membership_plan_known CHECK (plan_id IN (
    'individual', 'business', 'plus', 'creator', 'creator_pro', 'enterprise', 'enterprise_plus')),
  ADD CONSTRAINT membership_currency_known CHECK (currency IN ('mxn', 'usd')),
  ADD CONSTRAINT membership_interval_known CHECK (billing_interval IN ('month', 'year')),
  ADD CONSTRAINT membership_amount_consistent CHECK (
    amount_minor > 0
    AND (
      -- legacy plans: MXN, monthly, exact prices
      (plan_id IN ('individual', 'business')
        AND currency = 'mxn' AND billing_interval = 'month'
        AND amount_mxn IN (229, 699) AND amount_minor = amount_mxn * 100)
      OR
      -- price-ladder tiers: USD, no peso column
      (plan_id NOT IN ('individual', 'business')
        AND currency = 'usd' AND amount_mxn IS NULL)
    )
  );
