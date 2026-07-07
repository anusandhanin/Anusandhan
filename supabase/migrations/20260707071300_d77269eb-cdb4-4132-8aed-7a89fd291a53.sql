
-- Unified content registry
CREATE TABLE IF NOT EXISTS public.learning_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  exam TEXT,
  subject TEXT,
  chapter TEXT,
  topic TEXT,
  difficulty TEXT,
  language TEXT DEFAULT 'en',
  tags TEXT[] NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'ai',
  version INTEGER NOT NULL DEFAULT 1,
  quality_score NUMERIC NOT NULL DEFAULT 0,
  usage_count INTEGER NOT NULL DEFAULT 0,
  bookmark_count INTEGER NOT NULL DEFAULT 0,
  linked_asset_ids UUID[] NOT NULL DEFAULT '{}',
  route_to TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_assets TO authenticated;
GRANT ALL ON public.learning_assets TO service_role;

ALTER TABLE public.learning_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own learning assets"
  ON public.learning_assets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS learning_assets_user_updated_idx
  ON public.learning_assets(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS learning_assets_type_idx
  ON public.learning_assets(user_id, asset_type);
CREATE INDEX IF NOT EXISTS learning_assets_topic_idx
  ON public.learning_assets(user_id, topic);

-- updated_at trigger (reuse project fn if present)
CREATE OR REPLACE FUNCTION public.tg_learning_assets_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS learning_assets_touch ON public.learning_assets;
CREATE TRIGGER learning_assets_touch
  BEFORE UPDATE ON public.learning_assets
  FOR EACH ROW EXECUTE FUNCTION public.tg_learning_assets_touch();

-- Unified read-only view. Union registry with existing content tables.
-- Every row shape: id, user_id, asset_type, title, subject, topic, updated_at, route_to
CREATE OR REPLACE VIEW public.learning_assets_unified AS
  SELECT
    la.id, la.user_id, la.asset_type, la.title, la.subject,
    la.topic, la.updated_at,
    COALESCE(la.route_to, '/library') AS route_to
  FROM public.learning_assets la
  UNION ALL
  SELECT
    n.id, n.user_id, 'note'::text AS asset_type, n.title, n.subject,
    n.topic, n.updated_at,
    '/ai/notes' AS route_to
  FROM public.ai_notes n
  UNION ALL
  SELECT
    d.id, d.user_id, 'flashcards'::text, d.title, d.subject,
    NULL::text AS topic, d.updated_at,
    '/ai/flashcards-studio' AS route_to
  FROM public.ai_flashcard_decks d
  UNION ALL
  SELECT
    q.id, q.user_id, 'quiz'::text, q.title, NULL::text AS subject,
    NULL::text AS topic, q.updated_at,
    ('/quiz/' || q.id::text) AS route_to
  FROM public.ai_generated_quizzes q
  UNION ALL
  SELECT
    s.id, s.user_id, 'raman_session'::text, s.title, NULL::text AS subject,
    NULL::text AS topic, s.updated_at,
    '/ai/nova' AS route_to
  FROM public.ai_tutor_sessions s;

GRANT SELECT ON public.learning_assets_unified TO authenticated;
