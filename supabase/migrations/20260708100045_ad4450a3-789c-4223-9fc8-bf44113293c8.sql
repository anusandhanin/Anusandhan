
-- Extend existing learning_events with richer context (nullable, additive)
ALTER TABLE public.learning_events
  ADD COLUMN IF NOT EXISTS chapter text,
  ADD COLUMN IF NOT EXISTS concept_id uuid,
  ADD COLUMN IF NOT EXISTS concept_name text,
  ADD COLUMN IF NOT EXISTS attempt_id uuid,
  ADD COLUMN IF NOT EXISTS question_id uuid,
  ADD COLUMN IF NOT EXISTS outcome text,
  ADD COLUMN IF NOT EXISTS exam text,
  ADD COLUMN IF NOT EXISTS exam_year integer,
  ADD COLUMN IF NOT EXISTS mock_name text,
  ADD COLUMN IF NOT EXISTS question_type text,
  ADD COLUMN IF NOT EXISTS question_source text,
  ADD COLUMN IF NOT EXISTS dedupe_key text;

CREATE UNIQUE INDEX IF NOT EXISTS learning_events_user_dedupe_uidx
  ON public.learning_events(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS learning_events_user_occurred_idx
  ON public.learning_events(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS learning_events_user_outcome_idx
  ON public.learning_events(user_id, outcome);
CREATE INDEX IF NOT EXISTS learning_events_user_topic_idx
  ON public.learning_events(user_id, subject, topic);
CREATE INDEX IF NOT EXISTS learning_events_attempt_idx
  ON public.learning_events(attempt_id);

-- ============================================================
-- learning_classifications: AI mistake reasoning kept separate
-- ============================================================
CREATE TABLE IF NOT EXISTS public.learning_classifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.learning_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  primary_reason text NOT NULL,
  secondary_reasons text[] DEFAULT '{}',
  confidence_score numeric,
  ai_explanation text,
  model text,
  classified_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_classifications TO authenticated;
GRANT ALL ON public.learning_classifications TO service_role;
ALTER TABLE public.learning_classifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own classifications" ON public.learning_classifications
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS learning_classifications_event_idx
  ON public.learning_classifications(event_id);
CREATE INDEX IF NOT EXISTS learning_classifications_user_idx
  ON public.learning_classifications(user_id, classified_at DESC);

-- ============================================================
-- student_profile: Raman's incremental understanding
-- ============================================================
CREATE TABLE IF NOT EXISTS public.student_profile (
  user_id uuid PRIMARY KEY,
  learning_style text,
  weak_subjects jsonb NOT NULL DEFAULT '[]'::jsonb,
  weak_chapters jsonb NOT NULL DEFAULT '[]'::jsonb,
  weak_topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  weak_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  strong_topics jsonb NOT NULL DEFAULT '[]'::jsonb,
  strong_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  mastered_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
  confidence_trends jsonb NOT NULL DEFAULT '{}'::jsonb,
  speed_trends jsonb NOT NULL DEFAULT '{}'::jsonb,
  pacing_profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  readiness jsonb NOT NULL DEFAULT '{}'::jsonb,
  preferred_difficulty text,
  study_streak_days integer NOT NULL DEFAULT 0,
  learning_velocity numeric,
  retention_score numeric,
  revision_health numeric,
  exam_readiness numeric,
  profile_version integer NOT NULL DEFAULT 1,
  events_processed integer NOT NULL DEFAULT 0,
  last_event_at timestamptz,
  last_updated timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_profile TO authenticated;
GRANT ALL ON public.student_profile TO service_role;
ALTER TABLE public.student_profile ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own profile" ON public.student_profile
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- learning_insights: append-only feed
-- ============================================================
CREATE TABLE IF NOT EXISTS public.learning_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  body text,
  metric jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_event_id uuid REFERENCES public.learning_events(id) ON DELETE SET NULL,
  dismissed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_insights TO authenticated;
GRANT ALL ON public.learning_insights TO service_role;
ALTER TABLE public.learning_insights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own insights" ON public.learning_insights
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS learning_insights_user_created_idx
  ON public.learning_insights(user_id, created_at DESC);

-- ============================================================
-- recovery_tasks: generated study plan tasks
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recovery_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  bucket text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  description text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  estimated_minutes integer,
  status text NOT NULL DEFAULT 'pending',
  due_at timestamptz,
  completed_at timestamptz,
  source_profile_version integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.recovery_tasks TO authenticated;
GRANT ALL ON public.recovery_tasks TO service_role;
ALTER TABLE public.recovery_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own recovery tasks" ON public.recovery_tasks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS recovery_tasks_user_status_idx
  ON public.recovery_tasks(user_id, status, bucket);

-- ============================================================
-- classification queue: async, non-blocking
-- ============================================================
CREATE TABLE IF NOT EXISTS public.learning_classification_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_id uuid NOT NULL REFERENCES public.learning_events(id) ON DELETE CASCADE,
  attempt_id uuid,
  status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  queued_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (event_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_classification_queue TO authenticated;
GRANT ALL ON public.learning_classification_queue TO service_role;
ALTER TABLE public.learning_classification_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own queue" ON public.learning_classification_queue
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS lcq_status_idx
  ON public.learning_classification_queue(status, queued_at);

-- updated_at trigger reused
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS recovery_tasks_touch ON public.recovery_tasks;
CREATE TRIGGER recovery_tasks_touch BEFORE UPDATE ON public.recovery_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
