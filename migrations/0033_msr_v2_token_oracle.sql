-- MSR-F v2 · oráculo local de tokens (planificador, NO fuente de verdad).
-- Sucesora aditiva de 0032: depende de msr_v2_federations, msr_v2_receipt_edges
-- y de la función msr_v2_forbid_mutation creada allí. No se ha aplicado ni
-- verificado contra un PostgreSQL real en esta revisión.
--
-- Una reserva del oráculo no es un recibo certificado. Los hijos definitivos se
-- registran en msr_v2_receipt_edges cuando existe certificado de quórum; esta
-- tabla solo impide reutilizar un padre y cuenta los forks locales permitidos.

CREATE TABLE IF NOT EXISTS public.msr_v2_oracle_tokens (
  id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 128),
  federation_id smallint NOT NULL REFERENCES public.msr_v2_federations(federation_id),
  parent_hash text NOT NULL CHECK (parent_hash = 'genesis' OR parent_hash ~ '^[0-9a-f]{64}$'),
  lane text NOT NULL CHECK (lane IN ('strong_k1', 'eventual_kn')),
  max_forks_k integer NOT NULL CHECK (max_forks_k >= 1),
  actor text NOT NULL CHECK (length(actor) BETWEEN 1 AND 128),
  issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  consumed_child_hash text CHECK (consumed_child_hash IS NULL OR consumed_child_hash ~ '^[0-9a-f]{64}$'),
  CHECK ((lane = 'strong_k1' AND max_forks_k = 1) OR (lane = 'eventual_kn' AND max_forks_k >= 1)),
  CHECK ((consumed_at IS NULL) = (consumed_child_hash IS NULL)),
  CHECK (expires_at > issued_at)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_msr_v2_oracle_strong_k1
  ON public.msr_v2_oracle_tokens (federation_id, parent_hash) WHERE lane = 'strong_k1';
CREATE INDEX IF NOT EXISTS idx_msr_v2_oracle_expiry
  ON public.msr_v2_oracle_tokens (expires_at) WHERE consumed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.msr_v2_oracle_reservations (
  token_id text PRIMARY KEY REFERENCES public.msr_v2_oracle_tokens(id) ON DELETE RESTRICT,
  federation_id smallint NOT NULL REFERENCES public.msr_v2_federations(federation_id),
  parent_hash text NOT NULL CHECK (parent_hash = 'genesis' OR parent_hash ~ '^[0-9a-f]{64}$'),
  child_hash text NOT NULL UNIQUE CHECK (child_hash ~ '^[0-9a-f]{64}$'),
  lane text NOT NULL CHECK (lane IN ('strong_k1', 'eventual_kn')),
  max_forks_k integer NOT NULL CHECK (max_forks_k >= 1),
  epoch bigint CHECK (epoch IS NULL OR epoch >= 0),
  cert_sha256 text CHECK (cert_sha256 IS NULL OR cert_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (federation_id, parent_hash, child_hash),
  CHECK ((lane = 'strong_k1' AND max_forks_k = 1) OR (lane = 'eventual_kn' AND max_forks_k >= 1))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_msr_v2_oracle_strong_single_child
  ON public.msr_v2_oracle_reservations (federation_id, parent_hash) WHERE lane = 'strong_k1';
CREATE INDEX IF NOT EXISTS idx_msr_v2_oracle_reservations_parent
  ON public.msr_v2_oracle_reservations (federation_id, parent_hash);

CREATE OR REPLACE FUNCTION public.msr_v2_oracle_token_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.consumed_at IS NOT NULL THEN
      RAISE EXCEPTION 'msr_v2: un token consumido no se borra';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR
     NEW.federation_id IS DISTINCT FROM OLD.federation_id OR
     NEW.parent_hash IS DISTINCT FROM OLD.parent_hash OR
     NEW.lane IS DISTINCT FROM OLD.lane OR
     NEW.max_forks_k IS DISTINCT FROM OLD.max_forks_k OR
     NEW.actor IS DISTINCT FROM OLD.actor OR
     NEW.issued_at IS DISTINCT FROM OLD.issued_at OR
     NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
    RAISE EXCEPTION 'msr_v2: los campos del token son inmutables';
  END IF;

  IF OLD.consumed_at IS NOT NULL AND
     (NEW.consumed_at IS DISTINCT FROM OLD.consumed_at OR
      NEW.consumed_child_hash IS DISTINCT FROM OLD.consumed_child_hash) THEN
    RAISE EXCEPTION 'msr_v2: un token solo puede consumirse una vez';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS msr_v2_oracle_tokens_guard ON public.msr_v2_oracle_tokens;
CREATE TRIGGER msr_v2_oracle_tokens_guard
BEFORE UPDATE OR DELETE ON public.msr_v2_oracle_tokens
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_oracle_token_guard();

DROP TRIGGER IF EXISTS msr_v2_oracle_reservations_append_only ON public.msr_v2_oracle_reservations;
CREATE TRIGGER msr_v2_oracle_reservations_append_only
BEFORE UPDATE OR DELETE ON public.msr_v2_oracle_reservations
FOR EACH ROW EXECUTE FUNCTION public.msr_v2_forbid_mutation();
