-- BiblioGraph V3 durable relational substrate (0058).
-- Additive migration. The service layer remains responsible for runtime schema validation,
-- authorization, immutable revisions and audit-chain verification.
CREATE TABLE IF NOT EXISTS public.biblio_graph_entities (
  id varchar(256) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  kind varchar(64) NOT NULL,
  state varchar(32) NOT NULL DEFAULT 'DISCOVERED',
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_entities_kind_check CHECK (kind IN (
    'BOOK','BOOK_EDITION','BOOK_CHAPTER','PAPER','PREPRINT','THESIS','REPORT','DATASET','SOFTWARE',
    'REPOSITORY','RELEASE','DOCUMENT','CONCEPT','TOPIC','THEORY','METHOD','ALGORITHM','PROTOCOL',
    'STANDARD','TECHNOLOGY','ONTOLOGY','CLAIM','EVIDENCE','EVIDENCE_SPAN','ASSESSMENT','CONTRADICTION',
    'RETRACTION','CORRECTION','PERSON','ORGANIZATION','RESEARCH_GROUP','PROJECT','INSTITUTION','SKILL',
    'TOOL','AGENT','WORKFLOW','PROMPT','PROMPT_VERSION','CAPABILITY','POLICY','AUDIO','VIDEO','TRANSCRIPT',
    'TIMECODE','IMAGE','DIAGRAM','EXERCISE','LESSON','AUDIT_EVENT','AUTHORIZATION_DECISION',
    'INTEGRITY_MANIFEST','SIGNATURE','KNOWLEDGE_VERSION','TRUST_ASSERTION'
  )),
  CONSTRAINT biblio_graph_entities_state_check CHECK (state IN (
    'DISCOVERED','IDENTIFIED','DOCUMENTED','EVIDENCE_ANCHORED','VERIFIED','CONTRADICTED','RETRACTED','REJECTED'
  )),
  CONSTRAINT biblio_graph_entities_owner_id_id_uq UNIQUE (owner_id, id)
);

CREATE INDEX IF NOT EXISTS biblio_graph_entities_owner_kind_updated_idx
  ON public.biblio_graph_entities (owner_id, kind, updated_at DESC);
CREATE INDEX IF NOT EXISTS biblio_graph_entities_owner_state_idx
  ON public.biblio_graph_entities (owner_id, state);

CREATE TABLE IF NOT EXISTS public.biblio_graph_edges (
  edge_id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  source_id varchar(256) NOT NULL,
  target_id varchar(256) NOT NULL,
  relation varchar(64) NOT NULL,
  assertion_status varchar(32) NOT NULL DEFAULT 'PROPOSED'
    CHECK (assertion_status IN ('PROPOSED','EVIDENCE_PENDING','ASSESSED','VERIFIED','REJECTED')),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_edges_relation_check CHECK (relation IN (
    'CITES','REFERENCES','PUBLISHED_BY','AUTHORED_BY','VERSION_OF','SUPERSEDES','DERIVED_FROM',
    'IMPLEMENTS','DESCRIBES','SUPPORTS','CONTRADICTS','REFINES','EXTENDS','REPLICATES','CHALLENGES',
    'USES_METHOD','EVALUATES','IS_A','PART_OF','INSTANCE_OF','RELATED_TO','EQUIVALENT_TO','DEPENDS_ON',
    'REQUIRES_SKILL','USES_TOOL','EXECUTES_WORKFLOW','CONTROLLED_BY_POLICY','AUTHORIZED_BY','EXTRACTED_FROM',
    'VERIFIED_AGAINST','SIGNED_BY','IMPORTED_FROM','GENERATED_BY','SUPPORTED_BY','CONTRADICTED_BY',
    'EVIDENCE_FOR','EVALUATES_CLAIM'
  )),
  CONSTRAINT biblio_graph_edges_source_owner_fk
    FOREIGN KEY (owner_id, source_id) REFERENCES public.biblio_graph_entities(owner_id, id) ON DELETE RESTRICT,
  CONSTRAINT biblio_graph_edges_target_owner_fk
    FOREIGN KEY (owner_id, target_id) REFERENCES public.biblio_graph_entities(owner_id, id) ON DELETE RESTRICT,
  CONSTRAINT biblio_graph_edges_owner_edge_uq UNIQUE (owner_id, edge_id)
);

CREATE INDEX IF NOT EXISTS biblio_graph_edges_owner_source_idx ON public.biblio_graph_edges(owner_id, source_id);
CREATE INDEX IF NOT EXISTS biblio_graph_edges_owner_target_idx ON public.biblio_graph_edges(owner_id, target_id);
CREATE INDEX IF NOT EXISTS biblio_graph_edges_owner_relation_idx ON public.biblio_graph_edges(owner_id, relation);

CREATE TABLE IF NOT EXISTS public.biblio_graph_audit_events (
  event_id varchar(128) PRIMARY KEY,
  owner_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  sequence bigint NOT NULL CHECK (sequence > 0),
  principal_id text NOT NULL,
  action varchar(64) NOT NULL,
  resource_id varchar(256) NOT NULL,
  decision_id varchar(256) NOT NULL,
  policy_version varchar(128) NOT NULL,
  payload_hash_sha256 varchar(64) NOT NULL CHECK (payload_hash_sha256 ~ '^[0-9a-f]{64}$'),
  previous_hash_sha256 varchar(64) CHECK (previous_hash_sha256 IS NULL OR previous_hash_sha256 ~ '^[0-9a-f]{64}$'),
  event_hash_sha256 varchar(64) NOT NULL CHECK (event_hash_sha256 ~ '^[0-9a-f]{64}$'),
  occurred_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT biblio_graph_audit_owner_sequence_uq UNIQUE (owner_id, sequence),
  CONSTRAINT biblio_graph_audit_owner_event_hash_uq UNIQUE (owner_id, event_hash_sha256)
);
CREATE INDEX IF NOT EXISTS biblio_graph_audit_owner_created_idx
  ON public.biblio_graph_audit_events(owner_id, created_at DESC);
