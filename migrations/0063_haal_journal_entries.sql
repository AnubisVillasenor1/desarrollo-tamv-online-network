-- HAAL native journal (append-only hash chain)
-- Stores deterministic HAAL execution evidence. No secrets.

CREATE TABLE IF NOT EXISTS public.haal_journal_entries (
  seq BIGINT PRIMARY KEY,
  previous_hash CHAR(64) NOT NULL,
  digest CHAR(64) NOT NULL UNIQUE,
  event JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_haal_journal_entries_created_at
  ON public.haal_journal_entries (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_haal_journal_entries_trace
  ON public.haal_journal_entries ((event->>'traceId'));
