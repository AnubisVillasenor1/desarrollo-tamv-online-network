-- 0060_isabella_runtime_state.sql
-- Isabella ML runtime state: replay nonces for assertions/heartbeats and the
-- heptafederated heartbeat/liveness state machine.
-- Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.
--
-- Adapted from the supplied `drizzle/migrations/0056_isabella_runtime_state.sql`
-- draft to the repository's canonical `migrations/` directory. Sequence 0060 was
-- assigned in December 2026 because the original 0058 clashed with
-- `0058_biblio_graph_v3.sql`; the fail-closed migration plan rejected the
-- collision before any environment applied this file. The migrator wraps each
-- migration in its own transaction, so this file intentionally has no top-level
-- BEGIN/COMMIT pair.
--
-- Additive and idempotent. It does not register nodes, verify heartbeats or
-- declare any federation operational by itself.

CREATE TABLE IF NOT EXISTS public.isabella_replay_nonces (
  scope   VARCHAR(160) NOT NULL,
  nonce   VARCHAR(128) NOT NULL,
  seen_at TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (scope, nonce),
  CONSTRAINT chk_isabella_replay_scope_nonempty CHECK (length(btrim(scope)) > 0),
  CONSTRAINT chk_isabella_replay_nonce_nonempty CHECK (length(btrim(nonce)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_isabella_replay_seen
  ON public.isabella_replay_nonces (seen_at);

CREATE TABLE IF NOT EXISTS public.isabella_federation_state (
  federation       VARCHAR(2)  PRIMARY KEY,
  last_verified_at TIMESTAMPTZ NOT NULL,
  last_seq         BIGINT      NOT NULL DEFAULT 0,
  operational      BOOLEAN     NOT NULL DEFAULT TRUE,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_isabella_fed_state_id CHECK (federation ~ '^F[1-7]$'),
  CONSTRAINT chk_isabella_fed_state_seq CHECK (last_seq >= 0)
);

CREATE INDEX IF NOT EXISTS idx_isabella_fed_state_operational
  ON public.isabella_federation_state (operational, last_verified_at);

COMMENT ON TABLE public.isabella_replay_nonces IS
  'Single-use replay nonces for Isabella actor assertions and signed federation heartbeats. Cleanup may delete rows older than one day. Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses.';
COMMENT ON TABLE public.isabella_federation_state IS
  'Last verified signed heartbeat state per federation F1-F7. A missing or stale row is not operational; this table is not itself proof of a live node.';
