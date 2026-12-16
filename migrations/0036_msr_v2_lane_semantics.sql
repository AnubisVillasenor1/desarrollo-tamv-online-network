-- Correct lane semantics in the original 0032 schema.
-- strong_k1: at most one certified child per (federation, epoch, parent, slot).
-- eventual_kn: competing certificates may coexist. 0029/0030 are already assigned.
BEGIN;
DO $$ DECLARE c record; BEGIN
  FOR c IN SELECT conrelid::regclass AS rel, conname FROM pg_constraint
    WHERE conrelid IN ('public.msr_v2_quorum_certs'::regclass,'public.msr_v2_receipt_edges'::regclass)
      AND contype='c' AND pg_get_constraintdef(oid) LIKE '%slot = 0%'
  LOOP EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', c.rel, c.conname); END LOOP;
END $$;
ALTER TABLE public.msr_v2_quorum_certs DROP CONSTRAINT IF EXISTS msr_v2_quorum_certs_pkey;
ALTER TABLE public.msr_v2_quorum_certs ADD CONSTRAINT msr_v2_quorum_certs_pkey PRIMARY KEY (cert_sha256);
CREATE UNIQUE INDEX IF NOT EXISTS idx_msr_v2_strong_cert_single_child_per_slot ON public.msr_v2_quorum_certs (federation_id, epoch, parent_hash, slot) WHERE lane='strong_k1';
DROP INDEX IF EXISTS public.idx_msr_v2_strong_single_child;
CREATE UNIQUE INDEX idx_msr_v2_strong_single_child ON public.msr_v2_receipt_edges (federation_id, epoch, parent_hash, slot) WHERE lane='strong_k1';
COMMIT;
