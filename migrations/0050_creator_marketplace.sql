CREATE TABLE IF NOT EXISTS public.creator_stripe_accounts (
  user_id text PRIMARY KEY,
  stripe_account_id text NOT NULL UNIQUE,
  country char(2) NOT NULL,
  onboarding_status text NOT NULL DEFAULT 'pending',
  charges_enabled boolean NOT NULL DEFAULT false,
  payouts_enabled boolean NOT NULL DEFAULT false,
  details_submitted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  stripe_idempotency_key text UNIQUE,
  CONSTRAINT creator_stripe_accounts_status_check CHECK (onboarding_status IN ('pending','restricted','enabled','disabled'))
);

CREATE TABLE IF NOT EXISTS public.creator_marketplace_products (
  id text PRIMARY KEY,
  seller_user_id text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  price_minor integer NOT NULL,
  currency char(3) NOT NULL DEFAULT 'usd',
  status text NOT NULL DEFAULT 'pending_review',
  platform_fee_percent smallint NOT NULL DEFAULT 25,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by text,
  reviewed_at timestamptz,
  CONSTRAINT creator_marketplace_products_price_check CHECK (price_minor > 0),
  CONSTRAINT creator_marketplace_products_currency_check CHECK (currency IN ('usd','mxn')),
  CONSTRAINT creator_marketplace_products_status_check CHECK (status IN ('pending_review','approved','rejected','archived')),
  CONSTRAINT creator_marketplace_products_platform_fee_check CHECK (platform_fee_percent = 25)
);

CREATE INDEX IF NOT EXISTS creator_marketplace_products_public_idx ON public.creator_marketplace_products (status, created_at);
CREATE INDEX IF NOT EXISTS creator_marketplace_products_seller_idx ON public.creator_marketplace_products (seller_user_id, created_at DESC);
