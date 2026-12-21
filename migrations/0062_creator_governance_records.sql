-- 0062_creator_governance_records.sql
-- Creator governance records (append-only audit trail).
-- Modelo: proposal -> review -> evaluation -> execution -> evidence.
-- Proyecto impulsado con tecnologia latinoamericana TAMV ONLINE NETWORK - Orgullosamente Realmontenses.
-- Additive/idempotent. No BEGIN/COMMIT.

CREATE TABLE IF NOT EXISTS public.creator_governance_records (
  id           VARCHAR(64)  PRIMARY KEY,
  phase        VARCHAR(32)  NOT NULL,
  actor        VARCHAR(200) NOT NULL,
  decision     VARCHAR(16),
  reason       TEXT         NOT NULL,
  evidence_ref VARCHAR(500),
  at           TIMESTAMPTZ  NOT NULL,
  prev_hash    VARCHAR(64)  NOT NULL,
  hash         VARCHAR(64)  NOT NULL,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_cgr_phase CHECK (phase IN ('proposal','review','evaluation','execution','evidence')),
  CONSTRAINT chk_cgr_decision CHECK (decision IS NULL OR decision IN ('allow','deny','defer')),
  CONSTRAINT chk_cgr_hash CHECK (hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT chk_cgr_prev_hash CHECK (prev_hash = 'GENESIS' OR prev_hash ~ '^[a-f0-9]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_cgr_phase_at ON public.creator_governance_records (phase, at DESC);
CREATE INDEX IF NOT EXISTS idx_cgr_at ON public.creator_governance_records (at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_cgr_hash ON public.creator_governance_records (hash);
