-- 0061_bookpi_evidence_graph.sql
-- BookPI evidence graph (append-only hash chain). Minimal foundation for
-- decision -> code_change -> evidence/test/deployment/result traceability.
-- Proyecto impulsado con tecnologia latinoamericana TAMV ONLINE NETWORK - Orgullosamente Realmontenses.
--
-- Additive and idempotent. No BEGIN/COMMIT (migrator owns transaction).
-- This table stores evidence records; it does NOT by itself prove production deployment.

CREATE TABLE IF NOT EXISTS public.bookpi_evidence_nodes (
  id          VARCHAR(32)  PRIMARY KEY, -- bpi_<sha256-16>
  kind        VARCHAR(32)  NOT NULL,
  ref         VARCHAR(500) NOT NULL,
  title       VARCHAR(300) NOT NULL,
  status      VARCHAR(32)  NOT NULL,
  actor       VARCHAR(200),
  metadata    JSONB,
  at          TIMESTAMPTZ  NOT NULL,
  prev_hash   VARCHAR(64)  NOT NULL,
  hash        VARCHAR(64)  NOT NULL,
  integrity_alg VARCHAR(64),
  integrity_digest VARCHAR(64),
  integrity_signature TEXT,
  integrity_key_id VARCHAR(200),
  integrity_signed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_bookpi_evidence_kind CHECK (kind IN ('decision','code_change','evidence','test','deployment','result')),
  CONSTRAINT chk_bookpi_evidence_status CHECK (status IN ('declared','verified','failed','superseded')),
  CONSTRAINT chk_bookpi_evidence_ref_nonempty CHECK (length(btrim(ref)) >= 3),
  CONSTRAINT chk_bookpi_evidence_title_nonempty CHECK (length(btrim(title)) >= 3),
  CONSTRAINT chk_bookpi_evidence_hash_hex CHECK (hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT chk_bookpi_evidence_prev_hash CHECK (prev_hash = 'GENESIS' OR prev_hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT chk_bookpi_evidence_integrity_alg CHECK (integrity_alg IS NULL OR integrity_alg = 'sha256+ed25519:v1')
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_bookpi_evidence_hash ON public.bookpi_evidence_nodes (hash);
CREATE INDEX IF NOT EXISTS idx_bookpi_evidence_kind_at ON public.bookpi_evidence_nodes (kind, at DESC);
CREATE INDEX IF NOT EXISTS idx_bookpi_evidence_ref ON public.bookpi_evidence_nodes (ref);
CREATE INDEX IF NOT EXISTS idx_bookpi_evidence_at ON public.bookpi_evidence_nodes (at DESC);

COMMENT ON TABLE public.bookpi_evidence_nodes IS
  'Append-only BookPI evidence hash chain (SHA-256 + optional Ed25519 seal). Records are evidence metadata, not proof of production. Proyecto impulsado con tecnologia latinoamericana TAMV ONLINE NETWORK - Orgullosamente Realmontenses.';
