
-- =========================================================
-- LEARNING EVENTS
-- =========================================================
CREATE TABLE public.learning_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  source text,
  subject text,
  topic text,
  score numeric,
  duration_seconds integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX learning_events_user_time_idx
  ON public.learning_events (user_id, occurred_at DESC);
CREATE INDEX learning_events_user_type_idx
  ON public.learning_events (user_id, event_type);
CREATE INDEX learning_events_user_subject_idx
  ON public.learning_events (user_id, subject);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_events TO authenticated;
GRANT ALL ON public.learning_events TO service_role;
ALTER TABLE public.learning_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own learning events select" ON public.learning_events
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own learning events insert" ON public.learning_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learning events update" ON public.learning_events
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learning events delete" ON public.learning_events
  FOR DELETE USING (auth.uid() = user_id);

-- =========================================================
-- LEARNER STATS (cached summary)
-- =========================================================
CREATE TABLE public.learner_stats (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  weak_topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  strong_topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  subject_mastery jsonb NOT NULL DEFAULT '{}'::jsonb,
  revision_health numeric,
  study_consistency numeric,
  preferred_time_of_day text,
  preferred_learning_style text,
  learning_momentum numeric,
  recommended_next_topic text,
  ai_confidence_score numeric,
  events_seen integer NOT NULL DEFAULT 0,
  last_event_at timestamptz,
  last_computed_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learner_stats TO authenticated;
GRANT ALL ON public.learner_stats TO service_role;
ALTER TABLE public.learner_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own learner stats select" ON public.learner_stats
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own learner stats upsert" ON public.learner_stats
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learner stats update" ON public.learner_stats
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_learner_stats_updated_at
  BEFORE UPDATE ON public.learner_stats
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- Auto-bump learner_stats counters on every event (lightweight)
-- =========================================================
CREATE OR REPLACE FUNCTION public.on_learning_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.learner_stats (user_id, events_seen, last_event_at)
  VALUES (NEW.user_id, 1, NEW.occurred_at)
  ON CONFLICT (user_id) DO UPDATE
    SET events_seen = public.learner_stats.events_seen + 1,
        last_event_at = GREATEST(
          COALESCE(public.learner_stats.last_event_at, NEW.occurred_at),
          NEW.occurred_at
        ),
        updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_learning_event
  AFTER INSERT ON public.learning_events
  FOR EACH ROW EXECUTE FUNCTION public.on_learning_event();

-- =========================================================
-- DAILY MISSIONS
-- =========================================================
CREATE TABLE public.daily_missions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mission_date date NOT NULL,
  title text NOT NULL,
  summary text,
  tasks jsonb NOT NULL DEFAULT '[]'::jsonb,
  estimated_minutes integer,
  difficulty text,
  generated_by text NOT NULL DEFAULT 'ai',
  status text NOT NULL DEFAULT 'active',
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, mission_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_missions TO authenticated;
GRANT ALL ON public.daily_missions TO service_role;
ALTER TABLE public.daily_missions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own missions select" ON public.daily_missions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own missions insert" ON public.daily_missions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own missions update" ON public.daily_missions
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own missions delete" ON public.daily_missions
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER trg_daily_missions_updated_at
  BEFORE UPDATE ON public.daily_missions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- =========================================================
-- USER DAILY AI CHALLENGES
-- =========================================================
CREATE TABLE public.user_daily_ai_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_date date NOT NULL,
  challenge_type text NOT NULL,
  title text NOT NULL,
  description text,
  target_value integer NOT NULL DEFAULT 1,
  xp_reward integer NOT NULL DEFAULT 20,
  progress integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX user_daily_ai_challenges_user_date_idx
  ON public.user_daily_ai_challenges (user_id, challenge_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_daily_ai_challenges TO authenticated;
GRANT ALL ON public.user_daily_ai_challenges TO service_role;
ALTER TABLE public.user_daily_ai_challenges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own ai challenges select" ON public.user_daily_ai_challenges
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own ai challenges insert" ON public.user_daily_ai_challenges
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own ai challenges update" ON public.user_daily_ai_challenges
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own ai challenges delete" ON public.user_daily_ai_challenges
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER trg_user_daily_ai_challenges_updated_at
  BEFORE UPDATE ON public.user_daily_ai_challenges
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
