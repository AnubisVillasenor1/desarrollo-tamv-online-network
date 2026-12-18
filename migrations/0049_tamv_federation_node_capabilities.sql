BEGIN;

-- 0047 is already part of the migration history. All capability and
-- state-machine hardening is additive here so previously-applied databases
-- can advance without rewriting migration history.

ALTER TABLE public.tamv_federation_nodes
  ADD COLUMN IF NOT EXISTS allowed_tasks text[];

ALTER TABLE public.tamv_federation_nodes
  ALTER COLUMN allowed_tasks SET DEFAULT ARRAY['runtime.health','federation.echo']::text[];

UPDATE public.tamv_federation_nodes
   SET allowed_tasks = ARRAY['runtime.health','federation.echo']::text[]
 WHERE allowed_tasks IS NULL
    OR cardinality(allowed_tasks) = 0;

ALTER TABLE public.tamv_federation_nodes
  ALTER COLUMN allowed_tasks SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_nodes_allowed_tasks_cardinality'
  ) THEN
    ALTER TABLE public.tamv_federation_nodes
      ADD CONSTRAINT tamv_federation_nodes_allowed_tasks_cardinality
      CHECK (cardinality(allowed_tasks) >= 2) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_nodes_allowed_tasks_base'
  ) THEN
    ALTER TABLE public.tamv_federation_nodes
      ADD CONSTRAINT tamv_federation_nodes_allowed_tasks_base
      CHECK (allowed_tasks @> ARRAY['runtime.health','federation.echo']::text[]) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_nodes_allowed_tasks_whitelist'
  ) THEN
    ALTER TABLE public.tamv_federation_nodes
      ADD CONSTRAINT tamv_federation_nodes_allowed_tasks_whitelist
      CHECK (
        allowed_tasks <@ ARRAY[
          'runtime.health','federation.echo',
          'knowledge.lookup','isabella.inference'
        ]::text[]
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_nodes_knowledge_f4'
  ) THEN
    ALTER TABLE public.tamv_federation_nodes
      ADD CONSTRAINT tamv_federation_nodes_knowledge_f4
      CHECK (
        NOT (allowed_tasks @> ARRAY['knowledge.lookup']::text[])
        OR federation_code = 'F4'
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_nodes_isabella_f5'
  ) THEN
    ALTER TABLE public.tamv_federation_nodes
      ADD CONSTRAINT tamv_federation_nodes_isabella_f5
      CHECK (
        NOT (allowed_tasks @> ARRAY['isabella.inference']::text[])
        OR federation_code = 'F5'
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_jobs_knowledge_f4'
  ) THEN
    ALTER TABLE public.tamv_federation_jobs
      ADD CONSTRAINT tamv_federation_jobs_knowledge_f4
      CHECK (
        task_type <> 'knowledge.lookup'
        OR federation_code = 'F4'
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_jobs_isabella_f5'
  ) THEN
    ALTER TABLE public.tamv_federation_jobs
      ADD CONSTRAINT tamv_federation_jobs_isabella_f5
      CHECK (
        task_type <> 'isabella.inference'
        OR federation_code = 'F5'
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_jobs_lease_state'
  ) THEN
    ALTER TABLE public.tamv_federation_jobs
      ADD CONSTRAINT tamv_federation_jobs_lease_state
      CHECK (
        (
          status = 'leased'
          AND leased_by IS NOT NULL
          AND lease_token IS NOT NULL
          AND lease_expires_at IS NOT NULL
        )
        OR
        (
          status <> 'leased'
          AND leased_by IS NULL
          AND lease_token IS NULL
          AND lease_expires_at IS NULL
        )
      ) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'tamv_federation_jobs_completion_state'
  ) THEN
    ALTER TABLE public.tamv_federation_jobs
      ADD CONSTRAINT tamv_federation_jobs_completion_state
      CHECK (
        (
          status IN ('succeeded','dead_letter','cancelled')
          AND completed_at IS NOT NULL
        )
        OR
        (
          status NOT IN ('succeeded','dead_letter','cancelled')
          AND completed_at IS NULL
        )
      ) NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.tamv_federation_nodes
  VALIDATE CONSTRAINT tamv_federation_nodes_allowed_tasks_cardinality;
ALTER TABLE public.tamv_federation_nodes
  VALIDATE CONSTRAINT tamv_federation_nodes_allowed_tasks_base;
ALTER TABLE public.tamv_federation_nodes
  VALIDATE CONSTRAINT tamv_federation_nodes_allowed_tasks_whitelist;
ALTER TABLE public.tamv_federation_nodes
  VALIDATE CONSTRAINT tamv_federation_nodes_knowledge_f4;
ALTER TABLE public.tamv_federation_nodes
  VALIDATE CONSTRAINT tamv_federation_nodes_isabella_f5;

ALTER TABLE public.tamv_federation_jobs
  VALIDATE CONSTRAINT tamv_federation_jobs_knowledge_f4;
ALTER TABLE public.tamv_federation_jobs
  VALIDATE CONSTRAINT tamv_federation_jobs_isabella_f5;
ALTER TABLE public.tamv_federation_jobs
  VALIDATE CONSTRAINT tamv_federation_jobs_lease_state;
ALTER TABLE public.tamv_federation_jobs
  VALIDATE CONSTRAINT tamv_federation_jobs_completion_state;

COMMIT;
