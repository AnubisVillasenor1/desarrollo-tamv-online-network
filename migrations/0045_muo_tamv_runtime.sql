BEGIN;

CREATE TABLE IF NOT EXISTS public.muo_tamv_decisions (
  sequence BIGINT NOT NULL CHECK (sequence > 0),
  event_id TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  actor_user_id TEXT NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
  actor_ref TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('read','draft','mutate','publish','financial_settlement','learn','deploy')),
  mode TEXT NOT NULL CHECK (mode IN ('online','island')),
  context JSONB NOT NULL CHECK (jsonb_typeof(context) = 'object'),
  decision JSONB NOT NULL CHECK (jsonb_typeof(decision) = 'object'),
  evidence_refs TEXT[] NOT NULL CHECK (cardinality(evidence_refs) BETWEEN 1 AND 100),
  policy_version TEXT NOT NULL,
  request_digest TEXT NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}
  event_hash TEXT NOT NULL UNIQUE CHECK (event_hash ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_user_id, sequence),
  UNIQUE (actor_user_id, idempotency_key)
);

ALTER TABLE public.muo_tamv_decisions
  ADD COLUMN IF NOT EXISTS request_digest TEXT;

UPDATE public.muo_tamv_decisions
   SET request_digest = event_hash
 WHERE request_digest IS NULL;

ALTER TABLE public.muo_tamv_decisions
  ALTER COLUMN request_digest SET NOT NULL;

DO $
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.muo_tamv_decisions'::regclass
       AND conname = 'muo_tamv_decisions_request_digest_check'
  ) THEN
    ALTER TABLE public.muo_tamv_decisions
      ADD CONSTRAINT muo_tamv_decisions_request_digest_check
      CHECK (request_digest ~ '^[0-9a-f]{64}
  ON public.muo_tamv_decisions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS muo_tamv_decisions_action_created_idx
  ON public.muo_tamv_decisions (action, created_at DESC);

REVOKE ALL ON TABLE public.muo_tamv_decisions FROM PUBLIC;
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_mutation ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_mutation
  BEFORE UPDATE OR DELETE ON public.muo_tamv_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lgs_reject_audit_mutation();
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_truncate ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_truncate
  BEFORE TRUNCATE ON public.muo_tamv_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lgs_reject_audit_mutation();

COMMIT;
),
  previous_hash TEXT NOT NULL CHECK (previous_hash ~ '^[0-9a-f]{64}
  event_hash TEXT NOT NULL UNIQUE CHECK (event_hash ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_user_id, sequence),
  UNIQUE (actor_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS muo_tamv_decisions_actor_created_idx
  ON public.muo_tamv_decisions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS muo_tamv_decisions_action_created_idx
  ON public.muo_tamv_decisions (action, created_at DESC);

REVOKE ALL ON TABLE public.muo_tamv_decisions FROM PUBLIC;
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_mutation ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_mutation
  BEFORE UPDATE OR DELETE ON public.muo_tamv_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lgs_reject_audit_mutation();
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_truncate ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_truncate
  BEFORE TRUNCATE ON public.muo_tamv_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lgs_reject_audit_mutation();

COMMIT;
),
  event_hash TEXT NOT NULL UNIQUE CHECK (event_hash ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_user_id, sequence),
  UNIQUE (actor_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS muo_tamv_decisions_actor_created_idx
  ON public.muo_tamv_decisions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS muo_tamv_decisions_action_created_idx
  ON public.muo_tamv_decisions (action, created_at DESC);

REVOKE ALL ON TABLE public.muo_tamv_decisions FROM PUBLIC;
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_mutation ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_mutation
  BEFORE UPDATE OR DELETE ON public.muo_tamv_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lgs_reject_audit_mutation();
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_truncate ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_truncate
  BEFORE TRUNCATE ON public.muo_tamv_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lgs_reject_audit_mutation();

COMMIT;
);
  END IF;
END
$;

CREATE INDEX IF NOT EXISTS muo_tamv_decisions_actor_created_idx
  ON public.muo_tamv_decisions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS muo_tamv_decisions_action_created_idx
  ON public.muo_tamv_decisions (action, created_at DESC);

REVOKE ALL ON TABLE public.muo_tamv_decisions FROM PUBLIC;
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_mutation ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_mutation
  BEFORE UPDATE OR DELETE ON public.muo_tamv_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lgs_reject_audit_mutation();
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_truncate ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_truncate
  BEFORE TRUNCATE ON public.muo_tamv_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lgs_reject_audit_mutation();

COMMIT;
),
  previous_hash TEXT NOT NULL CHECK (previous_hash ~ '^[0-9a-f]{64}
  event_hash TEXT NOT NULL UNIQUE CHECK (event_hash ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_user_id, sequence),
  UNIQUE (actor_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS muo_tamv_decisions_actor_created_idx
  ON public.muo_tamv_decisions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS muo_tamv_decisions_action_created_idx
  ON public.muo_tamv_decisions (action, created_at DESC);

REVOKE ALL ON TABLE public.muo_tamv_decisions FROM PUBLIC;
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_mutation ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_mutation
  BEFORE UPDATE OR DELETE ON public.muo_tamv_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lgs_reject_audit_mutation();
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_truncate ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_truncate
  BEFORE TRUNCATE ON public.muo_tamv_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lgs_reject_audit_mutation();

COMMIT;
),
  event_hash TEXT NOT NULL UNIQUE CHECK (event_hash ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_user_id, sequence),
  UNIQUE (actor_user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS muo_tamv_decisions_actor_created_idx
  ON public.muo_tamv_decisions (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS muo_tamv_decisions_action_created_idx
  ON public.muo_tamv_decisions (action, created_at DESC);

REVOKE ALL ON TABLE public.muo_tamv_decisions FROM PUBLIC;
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_mutation ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_mutation
  BEFORE UPDATE OR DELETE ON public.muo_tamv_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lgs_reject_audit_mutation();
DROP TRIGGER IF EXISTS muo_tamv_decisions_no_truncate ON public.muo_tamv_decisions;
CREATE TRIGGER muo_tamv_decisions_no_truncate
  BEFORE TRUNCATE ON public.muo_tamv_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lgs_reject_audit_mutation();

COMMIT;
