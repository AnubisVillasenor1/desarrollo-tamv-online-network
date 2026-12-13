-- Funciones comunitarias del foro TAMV. Aditiva: no borra ni reescribe contenido.
ALTER TABLE public.forum_topics
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'discussion'
    CHECK (kind IN ('discussion', 'question', 'project', 'publication', 'announcement', 'event')),
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT ARRAY[]::text[] CHECK (cardinality(tags) <= 5),
  ADD COLUMN IF NOT EXISTS license text,
  ADD COLUMN IF NOT EXISTS external_doi text,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS pinned_at timestamptz,
  ADD COLUMN IF NOT EXISTS accepted_reply_id text REFERENCES public.forum_replies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS event_starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS event_url text;

ALTER TABLE public.forum_replies
  ADD COLUMN IF NOT EXISTS parent_reply_id text REFERENCES public.forum_replies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN IF NOT EXISTS edited_at timestamptz;

CREATE INDEX IF NOT EXISTS forum_topics_tags_idx ON public.forum_topics USING gin (tags);
CREATE INDEX IF NOT EXISTS forum_topics_kind_activity_idx
  ON public.forum_topics (kind, moderation_status, last_activity_at DESC);

-- Historial de versiones. El hash identifica el texto de cada versión.
CREATE TABLE IF NOT EXISTS public.forum_revisions (
  id text PRIMARY KEY,
  topic_id text NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  reply_id text REFERENCES public.forum_replies(id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version >= 1),
  title text,
  body text NOT NULL,
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS forum_revisions_topic_version_uidx
  ON public.forum_revisions (topic_id, version) WHERE reply_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS forum_revisions_reply_version_uidx
  ON public.forum_revisions (reply_id, version) WHERE reply_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.forum_bookmarks (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  topic_id text NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.forum_follows (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  topic_id text NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);
CREATE INDEX IF NOT EXISTS forum_follows_topic_idx ON public.forum_follows (topic_id);

CREATE TABLE IF NOT EXISTS public.forum_poll_options (
  id text PRIMARY KEY,
  topic_id text NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  position smallint NOT NULL,
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 120),
  UNIQUE (topic_id, position)
);

CREATE TABLE IF NOT EXISTS public.forum_poll_votes (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  topic_id text NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  option_id text NOT NULL REFERENCES public.forum_poll_options(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);

CREATE TABLE IF NOT EXISTS public.forum_event_rsvps (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  topic_id text NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);

-- Silenciamiento temporal: la persona conserva lectura y control sobre su contenido.
CREATE TABLE IF NOT EXISTS public.forum_sanctions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 1000),
  created_by text NOT NULL REFERENCES public."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  lifted_at timestamptz,
  lifted_by text REFERENCES public."user"(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS forum_sanctions_active_idx
  ON public.forum_sanctions (user_id, expires_at DESC) WHERE lifted_at IS NULL;

ALTER TABLE public.forum_notifications DROP CONSTRAINT IF EXISTS forum_notifications_notification_type_check;
ALTER TABLE public.forum_notifications
  ADD CONSTRAINT forum_notifications_notification_type_check
  CHECK (notification_type IN ('reply', 'report_resolved', 'moderation', 'accepted'));
