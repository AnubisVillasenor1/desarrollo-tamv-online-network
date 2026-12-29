-- OAuth state is one-use and short-lived; account tokens are encrypted in app code.
CREATE TABLE IF NOT EXISTS public.zenodo_oauth_states (
  state_hash text PRIMARY KEY CHECK (state_hash ~ '^[a-f0-9]{64}$'),
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zenodo_oauth_states_expiry_ck CHECK (expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS zenodo_oauth_states_expiry_idx ON public.zenodo_oauth_states (expires_at);

CREATE TABLE IF NOT EXISTS public.zenodo_connections (
  id text PRIMARY KEY CHECK (id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  scope text NOT NULL CHECK (char_length(scope) BETWEEN 1 AND 1000),
  access_token_ciphertext text,
  refresh_token_ciphertext text,
  access_token_expires_at timestamptz,
  encryption_key_version integer NOT NULL DEFAULT 1 CHECK (encryption_key_version = 1),
  linked_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zenodo_connections_active_tokens_ck CHECK (
    status <> 'active' OR (access_token_ciphertext IS NOT NULL AND access_token_expires_at IS NOT NULL)
  ),
  CONSTRAINT zenodo_connections_revoked_tokens_ck CHECK (
    status <> 'revoked' OR (access_token_ciphertext IS NULL AND refresh_token_ciphertext IS NULL)
  ),
  CONSTRAINT zenodo_connections_revoked_at_ck CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS zenodo_connections_active_user_uq ON public.zenodo_connections (user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS zenodo_connections_user_created_idx ON public.zenodo_connections (user_id, created_at DESC);
COMMENT ON TABLE public.zenodo_connections IS 'Zenodo OAuth account-link history; revocation clears locally encrypted tokens.';
COMMENT ON COLUMN public.zenodo_connections.access_token_ciphertext IS 'AES-256-GCM envelope bound to user_id and local connection id with authenticated additional data.';
COMMENT ON TABLE public.zenodo_oauth_states IS 'One-use Zenodo OAuth state hashes with a short expiration; the browser holds the raw state only in an HttpOnly cookie.';
