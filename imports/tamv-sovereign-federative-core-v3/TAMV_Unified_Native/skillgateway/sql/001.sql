BEGIN;
CREATE TABLE IF NOT EXISTS api_keys (id text PRIMARY KEY, tenant text NOT NULL, owner_id text NOT NULL, scopes text[] NOT NULL, verifier bytea NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz);
CREATE TABLE IF NOT EXISTS events (seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, tenant text NOT NULL, event_id uuid NOT NULL UNIQUE, topic text NOT NULL, payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS events_tenant_seq ON events(tenant,seq);
CREATE TABLE IF NOT EXISTS webhook_inbox (tenant text NOT NULL, event_id uuid NOT NULL, payload jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(tenant,event_id));
CREATE TABLE IF NOT EXISTS webhook_outbox (id uuid PRIMARY KEY, tenant text NOT NULL, destination_id text NOT NULL, payload jsonb NOT NULL, attempts int NOT NULL DEFAULT 0, due_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz);
CREATE TABLE IF NOT EXISTS ws_ticket_used (jti uuid PRIMARY KEY, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS nvida_revoked (id uuid PRIMARY KEY, tenant text NOT NULL, revoked_at timestamptz NOT NULL DEFAULT now());
COMMIT;
