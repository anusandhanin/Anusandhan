
-- Raman Quest — Foundation v1 schema

CREATE TABLE public.quest_definitions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subtitle TEXT,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('chapter','document','note','mock','pyq','manual')),
  source_id TEXT,
  exam TEXT,
  subject TEXT,
  chapter TEXT,
  difficulty TEXT NOT NULL DEFAULT 'balanced' CHECK (difficulty IN ('gentle','balanced','intense')),
  estimated_minutes INT NOT NULL DEFAULT 15,
  concept_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  blueprint JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX quest_definitions_owner_idx ON public.quest_definitions(owner_id);
CREATE INDEX quest_definitions_source_idx ON public.quest_definitions(source_kind, source_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quest_definitions TO authenticated;
GRANT ALL ON public.quest_definitions TO service_role;
ALTER TABLE public.quest_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own quests"
  ON public.quest_definitions FOR SELECT
  USING (auth.uid() = owner_id);
CREATE POLICY "Users create own quests"
  ON public.quest_definitions FOR INSERT
  WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Users update own quests"
  ON public.quest_definitions FOR UPDATE
  USING (auth.uid() = owner_id);
CREATE POLICY "Users delete own quests"
  ON public.quest_definitions FOR DELETE
  USING (auth.uid() = owner_id);

CREATE TABLE public.quest_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quest_definitions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress','completed','abandoned')),
  current_room_index INT NOT NULL DEFAULT 0,
  hints_used INT NOT NULL DEFAULT 0,
  retries INT NOT NULL DEFAULT 0,
  accuracy_pct NUMERIC(5,2),
  avg_time_ms INT,
  medal TEXT CHECK (medal IN ('bronze','silver','gold','diamond','master','legend')),
  xp_earned INT NOT NULL DEFAULT 0,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX quest_attempts_user_idx ON public.quest_attempts(user_id);
CREATE INDEX quest_attempts_quest_idx ON public.quest_attempts(quest_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quest_attempts TO authenticated;
GRANT ALL ON public.quest_attempts TO service_role;
ALTER TABLE public.quest_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own quest attempts"
  ON public.quest_attempts FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "Users create own quest attempts"
  ON public.quest_attempts FOR INSERT
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own quest attempts"
  ON public.quest_attempts FOR UPDATE
  USING (auth.uid() = user_id);
CREATE POLICY "Users delete own quest attempts"
  ON public.quest_attempts FOR DELETE
  USING (auth.uid() = user_id);

CREATE TABLE public.quest_room_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt_id UUID NOT NULL REFERENCES public.quest_attempts(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quest_definitions(id) ON DELETE CASCADE,
  room_index INT NOT NULL,
  challenge_kind TEXT NOT NULL,
  accuracy_pct NUMERIC(5,2) NOT NULL,
  time_ms INT NOT NULL,
  hints_used INT NOT NULL DEFAULT 0,
  concept_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  raw_result JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX quest_room_results_attempt_idx ON public.quest_room_results(attempt_id);
CREATE INDEX quest_room_results_user_idx ON public.quest_room_results(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quest_room_results TO authenticated;
GRANT ALL ON public.quest_room_results TO service_role;
ALTER TABLE public.quest_room_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own quest room results"
  ON public.quest_room_results FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "Users insert own quest room results"
  ON public.quest_room_results FOR INSERT
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own quest room results"
  ON public.quest_room_results FOR UPDATE
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.quest_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER quest_definitions_touch
  BEFORE UPDATE ON public.quest_definitions
  FOR EACH ROW EXECUTE FUNCTION public.quest_touch_updated_at();

CREATE TRIGGER quest_attempts_touch
  BEFORE UPDATE ON public.quest_attempts
  FOR EACH ROW EXECUTE FUNCTION public.quest_touch_updated_at();
