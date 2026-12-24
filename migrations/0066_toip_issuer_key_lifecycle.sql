-- TOIP trusted issuer key lifecycle. F1 authorization is verified by the application adapter;
-- this table does not itself establish identity or make an unverified assertion trusted.
CREATE TABLE IF NOT EXISTS public.toip_issuer_keys (
  issuer varchar(300) NOT NULL,
  key_fingerprint char(64) NOT NULL CHECK (key_fingerprint ~ '^[a-f0-9]{64}$'),
  public_key_der_base64 text NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('active', 'superseded', 'revoked')),
  authorization_digest char(64) NOT NULL CHECK (authorization_digest ~ '^[a-f0-9]{64}$'),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  replaced_by char(64),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (issuer, key_fingerprint),
  CONSTRAINT toip_key_validity_order CHECK (valid_until IS NULL OR valid_until >= valid_from),
  CONSTRAINT toip_key_replacement_shape CHECK ((status = 'superseded' AND replaced_by IS NOT NULL) OR (status <> 'superseded' AND replaced_by IS NULL)),
  CONSTRAINT toip_key_revocation_shape CHECK ((status = 'revoked' AND revoked_at IS NOT NULL) OR (status <> 'revoked' AND revoked_at IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS toip_one_active_key_per_issuer
  ON public.toip_issuer_keys (issuer) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS toip_issuer_keys_history_idx
  ON public.toip_issuer_keys (issuer, valid_from DESC);
