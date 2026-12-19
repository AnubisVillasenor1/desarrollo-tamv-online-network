-- Native CITEMESH media mesh persistence.
-- Additive schema; transaction ownership belongs to scripts/db-migrate.mjs.
CREATE TABLE IF NOT EXISTS public.citemesh_rooms (
  room_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 120),
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'unlisted', 'public')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  created_by text NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  ended_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((status = 'ended' AND ended_at IS NOT NULL) OR (status = 'active' AND ended_at IS NULL))
);

CREATE INDEX IF NOT EXISTS citemesh_rooms_created_by_idx
  ON public.citemesh_rooms (created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS citemesh_rooms_public_active_idx
  ON public.citemesh_rooms (created_at DESC)
  WHERE status = 'active' AND visibility = 'public';

CREATE TABLE IF NOT EXISTS public.citemesh_room_members (
  room_id uuid NOT NULL REFERENCES public.citemesh_rooms(room_id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'participant' CHECK (role IN ('owner', 'moderator', 'participant')),
  invited_by text REFERENCES public."user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS citemesh_room_members_user_idx
  ON public.citemesh_room_members (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.citemesh_sfu_nodes (
  node_id text PRIMARY KEY CHECK (node_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$'),
  region text NOT NULL CHECK (region ~ '^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$'),
  public_http_url text NOT NULL CHECK (public_http_url LIKE 'https://%'),
  public_ws_url text NOT NULL CHECK (public_ws_url LIKE 'wss://%'),
  health text NOT NULL DEFAULT 'healthy' CHECK (health IN ('healthy', 'degraded', 'unhealthy')),
  active_rooms integer NOT NULL DEFAULT 0 CHECK (active_rooms BETWEEN 0 AND 100000),
  participants integer NOT NULL DEFAULT 0 CHECK (participants BETWEEN 0 AND 1000000),
  capacity integer NOT NULL DEFAULT 100 CHECK (capacity BETWEEN 1 AND 1000000),
  producers integer NOT NULL DEFAULT 0 CHECK (producers BETWEEN 0 AND 1000000),
  cpu_percent double precision CHECK (cpu_percent IS NULL OR cpu_percent BETWEEN 0 AND 100),
  memory_percent double precision CHECK (memory_percent IS NULL OR memory_percent BETWEEN 0 AND 100),
  mesh_links jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(mesh_links) = 'array'),
  mesh_latency jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(mesh_latency) = 'object'),
  server_p95_latency_ms double precision CHECK (server_p95_latency_ms IS NULL OR server_p95_latency_ms BETWEEN 0 AND 60000),
  packet_loss_pct double precision CHECK (packet_loss_pct IS NULL OR packet_loss_pct BETWEEN 0 AND 100),
  version text NOT NULL DEFAULT '1.0.0' CHECK (length(version) BETWEEN 1 AND 64),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_error_code text CHECK (last_error_code IS NULL OR length(last_error_code) <= 128),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS citemesh_sfu_nodes_live_idx
  ON public.citemesh_sfu_nodes (health, last_seen_at DESC, region);

CREATE TABLE IF NOT EXISTS public.citemesh_sfu_heartbeat_nonces (
  node_id text NOT NULL CHECK (node_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$'),
  nonce text NOT NULL CHECK (nonce ~ '^[0-9A-Fa-f-]{36}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (node_id, nonce)
);
CREATE INDEX IF NOT EXISTS citemesh_sfu_heartbeat_nonces_expiry_idx
  ON public.citemesh_sfu_heartbeat_nonces (expires_at);

CREATE TABLE IF NOT EXISTS public.citemesh_media_quality_samples (
  sample_id bigserial PRIMARY KEY,
  node_id text REFERENCES public.citemesh_sfu_nodes(node_id) ON DELETE SET NULL,
  room_id uuid REFERENCES public.citemesh_rooms(room_id) ON DELETE SET NULL,
  user_id text REFERENCES public."user"(id) ON DELETE SET NULL,
  sample_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  rtt_ms double precision CHECK (rtt_ms IS NULL OR rtt_ms BETWEEN 0 AND 60000),
  jitter_ms double precision CHECK (jitter_ms IS NULL OR jitter_ms BETWEEN 0 AND 60000),
  packet_loss_pct double precision CHECK (packet_loss_pct IS NULL OR packet_loss_pct BETWEEN 0 AND 100),
  available_outgoing_bitrate_bps bigint CHECK (available_outgoing_bitrate_bps IS NULL OR available_outgoing_bitrate_bps BETWEEN 0 AND 1000000000),
  outgoing_bitrate_bps bigint CHECK (outgoing_bitrate_bps IS NULL OR outgoing_bitrate_bps BETWEEN 0 AND 1000000000),
  video_fps double precision CHECK (video_fps IS NULL OR video_fps BETWEEN 0 AND 240),
  quality_tier text CHECK (quality_tier IS NULL OR quality_tier IN ('low', 'balanced', 'high')),
  source text NOT NULL DEFAULT 'client' CHECK (source IN ('client', 'sfu', 'mesh')),
  region text,
  sample_idempotency_key text UNIQUE
);
CREATE INDEX IF NOT EXISTS citemesh_media_quality_time_idx
  ON public.citemesh_media_quality_samples (sample_at DESC);
CREATE INDEX IF NOT EXISTS citemesh_media_quality_region_time_idx
  ON public.citemesh_media_quality_samples (region, sample_at DESC);
CREATE INDEX IF NOT EXISTS citemesh_media_quality_room_time_idx
  ON public.citemesh_media_quality_samples (room_id, sample_at DESC);


-- The migration runner owns the transaction. PUBLIC is always revoked; hosted
-- roles are revoked only when present so clean PostgreSQL CI databases work
-- without provider-specific role bootstrap.
REVOKE ALL ON TABLE
  public.citemesh_rooms,
  public.citemesh_room_members,
  public.citemesh_sfu_nodes,
  public.citemesh_sfu_heartbeat_nonces,
  public.citemesh_media_quality_samples
FROM PUBLIC;
REVOKE USAGE, SELECT ON SEQUENCE public.citemesh_media_quality_samples_sample_id_seq FROM PUBLIC;

DO $citemesh_privileges$
DECLARE
  role_name text;
  table_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      FOREACH table_name IN ARRAY ARRAY[
        'citemesh_rooms',
        'citemesh_room_members',
        'citemesh_sfu_nodes',
        'citemesh_sfu_heartbeat_nonces',
        'citemesh_media_quality_samples'
      ] LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', table_name, role_name);
      END LOOP;
      EXECUTE format(
        'REVOKE USAGE, SELECT ON SEQUENCE public.citemesh_media_quality_samples_sample_id_seq FROM %I',
        role_name
      );
    END IF;
  END LOOP;
END
$citemesh_privileges$;
