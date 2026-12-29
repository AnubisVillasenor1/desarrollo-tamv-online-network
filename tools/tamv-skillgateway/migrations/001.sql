BEGIN;
CREATE TABLE IF NOT EXISTS tamv_keys (
 id text PRIMARY KEY, owner_id text NOT NULL, tenant_id text NOT NULL,
 environment text NOT NULL CHECK(environment IN ('test','live')),
 scopes text[] NOT NULL, verifier bytea NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','revoked')),
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tamv_keys_owner_idx ON tamv_keys(tenant_id,owner_id);
CREATE TABLE IF NOT EXISTS tamv_events (
 seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 id uuid UNIQUE NOT NULL, tenant_id text NOT NULL,
 topic text NOT NULL, payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tamv_events_replay_idx ON tamv_events(tenant_id,seq);
CREATE TABLE IF NOT EXISTS tamv_webhook_inbox (
 tenant_id text NOT NULL, event_id text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
 payload jsonb NOT NULL, PRIMARY KEY(tenant_id,event_id)
);
CREATE TABLE IF NOT EXISTS tamv_webhook_outbox (
 id uuid PRIMARY KEY, tenant_id text NOT NULL, endpoint_id text NOT NULL,
 payload jsonb NOT NULL, attempts integer NOT NULL DEFAULT 0,
 next_attempt_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz,
 locked_at timestamptz, last_error text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tamv_outbox_due_idx ON tamv_webhook_outbox(next_attempt_at) WHERE delivered_at IS NULL;
CREATE TABLE IF NOT EXISTS tamv_nvida_revocations (
 credential_id uuid PRIMARY KEY, tenant_id text NOT NULL, revoked_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
