-- Isabella memory audit events (0072).
-- Registro append-only de operaciones de memoria (Mem0 / MongoDB) por turno atendido.
-- No guarda contenido de usuario ni PII: solo IDs, digests, estado y metricas.

CREATE TABLE IF NOT EXISTS public.isabella_memory_events (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  request_id text NOT NULL,
  source text NOT NULL,
  provider text NOT NULL,
  status text NOT NULL,
  user_digest text,
  reply_digest text,
  memories_used integer NOT NULL DEFAULT 0,
  latency_ms integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS isabella_memory_events_user_created_idx
  ON public.isabella_memory_events (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS isabella_memory_events_created_idx
  ON public.isabella_memory_events (created_at DESC);
