-- TAMV agent session continuity (AHP-inspired, not an AHP compatibility claim).
-- The session intent is immutable; version/head_digest are assigned by the host.
CREATE TABLE IF NOT EXISTS public.agent_sessions (
  id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  status varchar(16) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'closed')),
  intent jsonb NOT NULL
    CHECK (jsonb_typeof(intent) = 'object'),
  intent_digest varchar(71) NOT NULL
    CHECK (intent_digest ~ '^sha256:[a-f0-9]{64}$'),
  channels jsonb NOT NULL
    CHECK (jsonb_typeof(channels) = 'array'),
  state jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(state) = 'object'),
  version bigint NOT NULL DEFAULT 0
    CHECK (version >= 0),
  head_digest varchar(71)
    CHECK (head_digest IS NULL OR head_digest ~ '^sha256:[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_sessions_owner_updated
  ON public.agent_sessions (owner_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_agent_sessions_status_updated
  ON public.agent_sessions (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.agent_session_events (
  id text PRIMARY KEY,
  session_id varchar(128) NOT NULL
    REFERENCES public.agent_sessions(id) ON DELETE CASCADE,
  sequence bigint NOT NULL
    CHECK (sequence > 0),
  action_id varchar(128) NOT NULL,
  channel varchar(32) NOT NULL
    CHECK (channel IN ('root', 'session', 'chat', 'terminal', 'mcp', 'telemetry')),
  channel_uri text NOT NULL,
  type varchar(128) NOT NULL,
  actor_id text NOT NULL,
  client_id varchar(128) NOT NULL,
  device_id varchar(128),
  payload jsonb NOT NULL
    CHECK (jsonb_typeof(payload) = 'object'),
  payload_digest varchar(71) NOT NULL
    CHECK (payload_digest ~ '^sha256:[a-f0-9]{64}$'),
  previous_event_digest varchar(71)
    CHECK (previous_event_digest IS NULL OR previous_event_digest ~ '^sha256:[a-f0-9]{64}$'),
  event_digest varchar(71) NOT NULL
    CHECK (event_digest ~ '^sha256:[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_session_events_sequence_uq
  ON public.agent_session_events (session_id, sequence);

CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_session_events_action_uq
  ON public.agent_session_events (session_id, action_id);

CREATE INDEX IF NOT EXISTS idx_agent_session_events_resume
  ON public.agent_session_events (session_id, channel, sequence);
