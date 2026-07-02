
-- =========================================================
-- LEARNING SESSIONS
-- =========================================================
CREATE TABLE public.learning_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  duration_seconds integer,
  event_count integer NOT NULL DEFAULT 0,
  productivity_score numeric,
  focus_score numeric,
  interruption_count integer NOT NULL DEFAULT 0,
  completion_rate numeric,
  subjects jsonb NOT NULL DEFAULT '[]'::jsonb,
  device_type text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX learning_sessions_user_time_idx
  ON public.learning_sessions (user_id, started_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_sessions TO authenticated;
GRANT ALL ON public.learning_sessions TO service_role;
ALTER TABLE public.learning_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own sessions select" ON public.learning_sessions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own sessions insert" ON public.learning_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sessions update" ON public.learning_sessions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sessions delete" ON public.learning_sessions
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER trg_learning_sessions_updated_at
  BEFORE UPDATE ON public.learning_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- Richer learning_events
-- =========================================================
ALTER TABLE public.learning_events
  ADD COLUMN IF NOT EXISTS session_id uuid REFERENCES public.learning_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS subtopic text,
  ADD COLUMN IF NOT EXISTS difficulty text,
  ADD COLUMN IF NOT EXISTS accuracy numeric,
  ADD COLUMN IF NOT EXISTS confidence numeric,
  ADD COLUMN IF NOT EXISTS completion_percentage numeric,
  ADD COLUMN IF NOT EXISTS device_type text;

CREATE INDEX IF NOT EXISTS learning_events_session_idx
  ON public.learning_events (session_id) WHERE session_id IS NOT NULL;

-- =========================================================
-- Extended learner_stats
-- =========================================================
ALTER TABLE public.learner_stats
  ADD COLUMN IF NOT EXISTS attention_span numeric,
  ADD COLUMN IF NOT EXISTS learning_velocity numeric,
  ADD COLUMN IF NOT EXISTS knowledge_retention numeric,
  ADD COLUMN IF NOT EXISTS motivation_level numeric,
  ADD COLUMN IF NOT EXISTS burnout_risk numeric,
  ADD COLUMN IF NOT EXISTS exam_readiness numeric,
  ADD COLUMN IF NOT EXISTS recommendation_confidence numeric,
  ADD COLUMN IF NOT EXISTS quiz_performance_trend jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS confidence_trend jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS productivity_trend jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS trends jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS recommendations jsonb NOT NULL DEFAULT '{}'::jsonb;
