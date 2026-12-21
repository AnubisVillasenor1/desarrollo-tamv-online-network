-- BiblioGraph governance substrate (0059).
-- Stores governed records; it does not itself prove legal ownership or make rows immutable.
-- Authorization, append-only policy and retention remain service/database privilege responsibilities.

CREATE TABLE IF NOT EXISTS public.biblio_graph_license_assignments (
  assignment_id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  asset_id varchar(256) NOT NULL,
  package_name varchar(256) NOT NULL,
  domain varchar(40) NOT NULL CHECK (domain IN (
    'SCIENTIFIC_DOCUMENTATION','INTEROPERABILITY','COMMUNITY_SERVER','COMMERCIAL','THIRD_PARTY','PRIVATE_DATA'
  )),
  spdx_expression varchar(256) NOT NULL,
  public_distribution boolean NOT NULL DEFAULT false,
  approved_by text NOT NULL,
  approved_at timestamptz NOT NULL,
  rights_basis varchar(32) NOT NULL CHECK (rights_basis IN (
    'OWNED','CONTRIBUTOR_GRANT','THIRD_PARTY_PERMISSION','SERVICE_CONTRACT'
  )),
  instrument_ref text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_license_owner_assignment_uq UNIQUE (owner_id, assignment_id),
  CONSTRAINT biblio_graph_license_private_not_public CHECK (domain <> 'PRIVATE_DATA' OR public_distribution = false),
  CONSTRAINT biblio_graph_license_third_party_basis CHECK (domain <> 'THIRD_PARTY' OR rights_basis = 'THIRD_PARTY_PERMISSION'),
  CONSTRAINT biblio_graph_license_commercial_instrument CHECK (domain <> 'COMMERCIAL' OR instrument_ref IS NOT NULL),
  CONSTRAINT biblio_graph_license_service_instrument CHECK (rights_basis <> 'SERVICE_CONTRACT' OR instrument_ref IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS biblio_graph_license_owner_asset_idx
  ON public.biblio_graph_license_assignments(owner_id, asset_id, approved_at DESC);

CREATE TABLE IF NOT EXISTS public.biblio_graph_contributions (
  contribution_id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  repository_id varchar(256) NOT NULL,
  contributor_id text NOT NULL,
  commit_sha varchar(64) NOT NULL CHECK (commit_sha ~ '^[0-9a-fA-F]{40}([0-9a-fA-F]{24})?$'),
  affected_files jsonb NOT NULL CHECK (jsonb_typeof(affected_files) = 'array'),
  declared_license varchar(256) NOT NULL,
  rights_declaration_ref text,
  review_status varchar(24) NOT NULL DEFAULT 'SUBMITTED'
    CHECK (review_status IN ('SUBMITTED','UNDER_REVIEW','ACCEPTED','REJECTED')),
  technical_review_passed boolean NOT NULL DEFAULT false,
  security_review_passed boolean NOT NULL DEFAULT false,
  license_review_passed boolean NOT NULL DEFAULT false,
  accepted_at timestamptz,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_contribution_owner_id_uq UNIQUE (owner_id, contribution_id),
  CONSTRAINT biblio_graph_contribution_acceptance_gate CHECK (
    review_status <> 'ACCEPTED' OR (
      technical_review_passed = true AND security_review_passed = true
      AND license_review_passed = true AND rights_declaration_ref IS NOT NULL
      AND accepted_at IS NOT NULL
    )
  )
);
CREATE INDEX IF NOT EXISTS biblio_graph_contributions_owner_status_idx
  ON public.biblio_graph_contributions(owner_id, review_status, updated_at DESC);
CREATE INDEX IF NOT EXISTS biblio_graph_contributions_repo_commit_idx
  ON public.biblio_graph_contributions(owner_id, repository_id, commit_sha);

CREATE TABLE IF NOT EXISTS public.biblio_graph_governance_decisions (
  decision_id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  subject_id varchar(256) NOT NULL,
  decision_type varchar(32) NOT NULL CHECK (decision_type IN (
    'POLICY_CHANGE','ARCHITECTURE_CHANGE','LICENSE_CHANGE','SECURITY_EXCEPTION','RELEASE_APPROVAL','KNOWLEDGE_PROMOTION'
  )),
  proposer_id text NOT NULL,
  approver_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(approver_ids) = 'array'),
  rationale text NOT NULL,
  supporting_evidence_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(supporting_evidence_ids) = 'array'),
  previous_decision_id varchar(128),
  effective_at timestamptz NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'PROPOSED'
    CHECK (status IN ('PROPOSED','APPROVED','REJECTED','SUPERSEDED')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_decision_owner_id_uq UNIQUE (owner_id, decision_id),
  CONSTRAINT biblio_graph_decision_sensitive_evidence CHECK (
    decision_type NOT IN ('LICENSE_CHANGE','SECURITY_EXCEPTION','RELEASE_APPROVAL','KNOWLEDGE_PROMOTION')
    OR jsonb_array_length(supporting_evidence_ids) > 0
  ),
  CONSTRAINT biblio_graph_decision_approval_gate CHECK (
    status <> 'APPROVED' OR jsonb_array_length(approver_ids) > 0
  ),
  CONSTRAINT biblio_graph_decision_previous_owner_fk
    FOREIGN KEY (owner_id, previous_decision_id)
    REFERENCES public.biblio_graph_governance_decisions(owner_id, decision_id)
    DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX IF NOT EXISTS biblio_graph_decisions_owner_subject_idx
  ON public.biblio_graph_governance_decisions(owner_id, subject_id, effective_at DESC);
CREATE INDEX IF NOT EXISTS biblio_graph_decisions_owner_status_idx
  ON public.biblio_graph_governance_decisions(owner_id, status, effective_at DESC);

CREATE TABLE IF NOT EXISTS public.biblio_graph_operational_events (
  event_id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  operation_id varchar(128) NOT NULL,
  component varchar(128) NOT NULL,
  operation varchar(128) NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  status varchar(16) NOT NULL CHECK (status IN ('SUCCESS','PARTIAL','FAILED','BLOCKED')),
  duration_ms bigint CHECK (duration_ms IS NULL OR duration_ms >= 0),
  error_code varchar(128),
  trace_id varchar(128),
  policy_decision_id varchar(128),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  event_hash_sha256 varchar(64) NOT NULL CHECK (event_hash_sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_operational_owner_event_uq UNIQUE (owner_id, event_id),
  CONSTRAINT biblio_graph_operational_owner_hash_uq UNIQUE (owner_id, event_hash_sha256),
  CONSTRAINT biblio_graph_operational_time_order CHECK (completed_at IS NULL OR completed_at >= started_at)
);
CREATE INDEX IF NOT EXISTS biblio_graph_operational_owner_component_idx
  ON public.biblio_graph_operational_events(owner_id, component, created_at DESC);
CREATE INDEX IF NOT EXISTS biblio_graph_operational_owner_operation_idx
  ON public.biblio_graph_operational_events(owner_id, operation_id);
