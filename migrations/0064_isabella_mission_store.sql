-- Isabella mission store (append-only hash chain)
-- Stores mission plans/gates for auditability. No secrets.

CREATE TABLE IF NOT EXISTS public.isabella_mission_records (
  seq BIGINT PRIMARY KEY,
  request_id TEXT NOT NULL,
  mission_id TEXT NOT NULL,
  previous_hash CHAR(64) NOT NULL,
  hash CHAR(64) NOT NULL UNIQUE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_isabella_mission_records_created_at
  ON public.isabella_mission_records (created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_isabella_mission_records_request_id
  ON public.isabella_mission_records (request_id);

CREATE INDEX IF NOT EXISTS idx_isabella_mission_records_mission_id
  ON public.isabella_mission_records (mission_id);
