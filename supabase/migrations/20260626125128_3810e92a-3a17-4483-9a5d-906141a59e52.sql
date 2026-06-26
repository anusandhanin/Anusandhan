
CREATE TABLE public.nova_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Chat with Nova',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nova_sessions TO authenticated;
GRANT ALL ON public.nova_sessions TO service_role;
ALTER TABLE public.nova_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own nova sessions" ON public.nova_sessions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER nova_sessions_touch BEFORE UPDATE ON public.nova_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.nova_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.nova_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nova_messages TO authenticated;
GRANT ALL ON public.nova_messages TO service_role;
ALTER TABLE public.nova_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own nova messages" ON public.nova_messages FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX nova_messages_session_idx ON public.nova_messages(session_id, created_at);

CREATE TABLE public.nova_goals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  title TEXT NOT NULL,
  description TEXT,
  target INTEGER NOT NULL DEFAULT 1,
  progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nova_goals TO authenticated;
GRANT ALL ON public.nova_goals TO service_role;
ALTER TABLE public.nova_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own nova goals" ON public.nova_goals FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER nova_goals_touch BEFORE UPDATE ON public.nova_goals FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX nova_goals_user_date_idx ON public.nova_goals(user_id, goal_date DESC);

CREATE TABLE public.nova_recommendations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('next_lesson','next_quiz','weak_topic','motivation')),
  title TEXT NOT NULL,
  description TEXT,
  link TEXT,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  quiz_id UUID REFERENCES public.quizzes(id) ON DELETE SET NULL,
  score NUMERIC,
  priority INTEGER NOT NULL DEFAULT 0,
  dismissed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nova_recommendations TO authenticated;
GRANT ALL ON public.nova_recommendations TO service_role;
ALTER TABLE public.nova_recommendations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own nova recs" ON public.nova_recommendations FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER nova_recs_touch BEFORE UPDATE ON public.nova_recommendations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX nova_recs_user_idx ON public.nova_recommendations(user_id, kind, priority DESC);
