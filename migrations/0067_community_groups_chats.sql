-- Sector comunitario: grupos, canales de chat y mensajes.
-- Aditiva e idempotente: no modifica tablas del foro existentes.
-- Los mensajes se conservan como registro; la moderación cambia moderation_status
-- y las lecturas públicas sustituyen el cuerpo retirado por un marcador.

CREATE TABLE IF NOT EXISTS public.community_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) BETWEEN 3 AND 48),
  name text NOT NULL CHECK (length(name) BETWEEN 3 AND 80),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
  category text NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'research', 'projects', 'community')),
  visibility text NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'private')),
  join_policy text NOT NULL DEFAULT 'open'
    CHECK (join_policy IN ('open', 'request')),
  created_by text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_community_groups_created_at
  ON public.community_groups (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_groups_visibility
  ON public.community_groups (visibility, category);

CREATE TABLE IF NOT EXISTS public.community_group_members (
  group_id uuid NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'moderator', 'member')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_group_members_user
  ON public.community_group_members (user_id, status);

CREATE TABLE IF NOT EXISTS public.community_chat_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES public.community_groups(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) BETWEEN 2 AND 48),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  created_by text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS community_chat_channels_group_slug_unique
  ON public.community_chat_channels (group_id, slug)
  WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS community_chat_channels_plaza_slug_unique
  ON public.community_chat_channels (slug)
  WHERE group_id IS NULL;

CREATE TABLE IF NOT EXISTS public.community_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.community_chat_channels(id) ON DELETE CASCADE,
  author_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  reply_to_id uuid REFERENCES public.community_chat_messages(id) ON DELETE SET NULL,
  moderation_status text NOT NULL DEFAULT 'visible'
    CHECK (moderation_status IN ('visible', 'hidden', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_community_chat_messages_channel
  ON public.community_chat_messages (channel_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_community_chat_messages_author
  ON public.community_chat_messages (author_id, created_at DESC);
