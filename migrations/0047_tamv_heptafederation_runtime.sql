BEGIN;

CREATE TABLE IF NOT EXISTS public.tamv_federation_profiles (
  profile_id text PRIMARY KEY,
  version text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deprecated', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

INSERT INTO public.tamv_federation_profiles (profile_id, version, status)
VALUES ('tamv-hepta-operational-v2', '2.0.0', 'active')
ON CONFLICT (profile_id) DO UPDATE
SET version = EXCLUDED.version, status = EXCLUDED.status;

CREATE TABLE IF NOT EXISTS public.tamv_federation_domains (
  profile_id text NOT NULL REFERENCES public.tamv_federation_profiles(profile_id) ON DELETE RESTRICT,
  federation_code text NOT NULL CHECK (federation_code IN ('F1','F2','F3','F4','F5','F6','F7')),
  display_name text NOT NULL,
  responsibility text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'degraded', 'disabled')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (profile_id, federation_code)
);

INSERT INTO public.tamv_federation_domains
  (profile_id, federation_code, display_name, responsibility)
VALUES
  ('tamv-hepta-operational-v2', 'F1', 'Identidad y Soberanía', 'Identidad digital, credenciales, firma, control de usuarios y agentes; separación de datos personales.'),
  ('tamv-hepta-operational-v2', 'F2', 'Gobernanza y Políticas', 'RBAC/ABAC, políticas constitucionales, coordinación, contratos, autorización y auditoría.'),
  ('tamv-hepta-operational-v2', 'F3', 'Cómputo e Infraestructura', 'Nodos, cómputo distribuido, contenedores, GPU, cuotas y aislamiento de ejecución.'),
  ('tamv-hepta-operational-v2', 'F4', 'Conocimiento y Memoria', 'Fuentes, corpus, ontología, recuperación, linaje de datos y BookPI.'),
  ('tamv-hepta-operational-v2', 'F5', 'Sistemas Cognitivos', 'Isabella AI, razonamiento, inferencia, planificación y evaluación de agentes.'),
  ('tamv-hepta-operational-v2', 'F6', 'Red y Economía', 'Mensajería federada, transporte seguro, operaciones económicas, medición y liquidación.'),
  ('tamv-hepta-operational-v2', 'F7', 'Aplicaciones e Interacción', 'Interfaces, paneles, CLI, voz, experiencias digitales e integración territorial.')
ON CONFLICT (profile_id, federation_code) DO UPDATE
SET display_name = EXCLUDED.display_name,
    responsibility = EXCLUDED.responsibility;

CREATE TABLE IF NOT EXISTS public.tamv_federation_nodes (
  profile_id text NOT NULL,
  federation_code text NOT NULL,
  node_id text NOT NULL CHECK (node_id ~ '^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$'),
  public_key bytea NOT NULL CHECK (octet_length(public_key) = 32),
  key_thumbprint text NOT NULL CHECK (key_thumbprint ~ '^[a-f0-9]{64}$'),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  capabilities jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(capabilities) = 'object'),
  agent_version text,
  registered_by text REFERENCES public."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  PRIMARY KEY (profile_id, node_id),
  UNIQUE (profile_id, federation_code, node_id),
  UNIQUE (profile_id, key_thumbprint),
  FOREIGN KEY (profile_id, federation_code)
    REFERENCES public.tamv_federation_domains(profile_id, federation_code) ON DELETE RESTRICT,
  CHECK ((status = 'revoked' AND revoked_at IS NOT NULL) OR (status = 'active' AND revoked_at IS NULL))
);

CREATE INDEX IF NOT EXISTS tamv_federation_nodes_live_idx
  ON public.tamv_federation_nodes (profile_id, federation_code, last_seen_at DESC)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.tamv_federation_node_nonces (
  profile_id text NOT NULL,
  node_id text NOT NULL,
  nonce text NOT NULL CHECK (nonce ~ '^[A-Za-z0-9_-]{16,128}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (profile_id, node_id, nonce),
  FOREIGN KEY (profile_id, node_id)
    REFERENCES public.tamv_federation_nodes(profile_id, node_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS tamv_federation_node_nonces_expiry_idx
  ON public.tamv_federation_node_nonces (expires_at);

CREATE TABLE IF NOT EXISTS public.tamv_federation_jobs (
  job_id uuid PRIMARY KEY,
  profile_id text NOT NULL,
  federation_code text NOT NULL,
  task_type text NOT NULL CHECK (task_type IN ('runtime.health', 'federation.echo', 'knowledge.lookup', 'isabella.inference')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  requested_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'leased', 'retry_wait', 'succeeded', 'dead_letter', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 20),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  leased_by text,
  lease_token uuid,
  lease_expires_at timestamptz,
  result jsonb,
  result_sha256 text CHECK (result_sha256 IS NULL OR result_sha256 ~ '^[a-f0-9]{64}$'),
  error_code text CHECK (error_code IS NULL OR length(error_code) <= 128),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz,
  FOREIGN KEY (profile_id, federation_code)
    REFERENCES public.tamv_federation_domains(profile_id, federation_code) ON DELETE RESTRICT,
  FOREIGN KEY (profile_id, federation_code, leased_by)
    REFERENCES public.tamv_federation_nodes(profile_id, federation_code, node_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS tamv_federation_jobs_claim_idx
  ON public.tamv_federation_jobs (profile_id, federation_code, status, available_at, created_at);

CREATE INDEX IF NOT EXISTS tamv_federation_jobs_lease_idx
  ON public.tamv_federation_jobs (lease_expires_at)
  WHERE status = 'leased';

ALTER TABLE public.tamv_federation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tamv_federation_jobs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tamv_federation_jobs_domain_isolation ON public.tamv_federation_jobs;
CREATE POLICY tamv_federation_jobs_domain_isolation
  ON public.tamv_federation_jobs
  USING (
    coalesce(current_setting('app.tamv_federation_code', true), '') = '*'
    OR federation_code = coalesce(current_setting('app.tamv_federation_code', true), '')
  )
  WITH CHECK (
    coalesce(current_setting('app.tamv_federation_code', true), '') = '*'
    OR federation_code = coalesce(current_setting('app.tamv_federation_code', true), '')
  );

CREATE TABLE IF NOT EXISTS public.tamv_federation_event_heads (
  profile_id text NOT NULL,
  federation_code text NOT NULL,
  last_sequence bigint NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
  last_digest text NOT NULL DEFAULT repeat('0', 64) CHECK (last_digest ~ '^[a-f0-9]{64}$'),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (profile_id, federation_code),
  FOREIGN KEY (profile_id, federation_code)
    REFERENCES public.tamv_federation_domains(profile_id, federation_code) ON DELETE RESTRICT
);

INSERT INTO public.tamv_federation_event_heads (profile_id, federation_code)
SELECT 'tamv-hepta-operational-v2', federation_code
  FROM public.tamv_federation_domains
 WHERE profile_id = 'tamv-hepta-operational-v2'
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.tamv_federation_events (
  profile_id text NOT NULL,
  federation_code text NOT NULL,
  sequence bigint NOT NULL CHECK (sequence > 0),
  event_id uuid NOT NULL UNIQUE,
  event_type text NOT NULL CHECK (length(event_type) BETWEEN 1 AND 96),
  actor_type text NOT NULL CHECK (actor_type IN ('system', 'user', 'node')),
  actor_id text NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 128),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  previous_digest text NOT NULL CHECK (previous_digest ~ '^[a-f0-9]{64}$'),
  event_digest text NOT NULL UNIQUE CHECK (event_digest ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (profile_id, federation_code, sequence),
  FOREIGN KEY (profile_id, federation_code)
    REFERENCES public.tamv_federation_domains(profile_id, federation_code) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS tamv_federation_events_created_idx
  ON public.tamv_federation_events (profile_id, federation_code, created_at DESC);

CREATE OR REPLACE FUNCTION public.tamv_federation_forbid_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'tamv federation evidence is append-only: % on % is forbidden', TG_OP, TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS tamv_federation_events_no_update_delete ON public.tamv_federation_events;
CREATE TRIGGER tamv_federation_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.tamv_federation_events
  FOR EACH ROW EXECUTE FUNCTION public.tamv_federation_forbid_mutation();

DROP TRIGGER IF EXISTS tamv_federation_events_no_truncate ON public.tamv_federation_events;
CREATE TRIGGER tamv_federation_events_no_truncate
  BEFORE TRUNCATE ON public.tamv_federation_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.tamv_federation_forbid_mutation();

REVOKE UPDATE, DELETE, TRUNCATE ON public.tamv_federation_events FROM PUBLIC;

COMMIT;
