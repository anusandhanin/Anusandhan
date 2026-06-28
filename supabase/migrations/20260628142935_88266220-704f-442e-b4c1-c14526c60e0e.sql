
CREATE TABLE public.ai_quiz_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_quiz_folders TO authenticated;
GRANT ALL ON public.ai_quiz_folders TO service_role;
ALTER TABLE public.ai_quiz_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own quiz folders" ON public.ai_quiz_folders FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_ai_quiz_folders_touch BEFORE UPDATE ON public.ai_quiz_folders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.ai_generated_quizzes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  folder_id uuid REFERENCES public.ai_quiz_folders(id) ON DELETE SET NULL,
  title text NOT NULL,
  source_type text NOT NULL DEFAULT 'topic',
  source_content text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  pinned boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'ready',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_generated_quizzes TO authenticated;
GRANT ALL ON public.ai_generated_quizzes TO service_role;
ALTER TABLE public.ai_generated_quizzes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own generated quizzes" ON public.ai_generated_quizzes FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_ai_generated_quizzes_touch BEFORE UPDATE ON public.ai_generated_quizzes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.ai_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES public.ai_generated_quizzes(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  flagged jsonb NOT NULL DEFAULT '[]'::jsonb,
  current_index int NOT NULL DEFAULT 0,
  time_taken_seconds int NOT NULL DEFAULT 0,
  score numeric,
  accuracy numeric,
  correct_count int,
  total_count int,
  status text NOT NULL DEFAULT 'in_progress',
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_quiz_attempts TO authenticated;
GRANT ALL ON public.ai_quiz_attempts TO service_role;
ALTER TABLE public.ai_quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own ai quiz attempts" ON public.ai_quiz_attempts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_ai_quiz_attempts_touch BEFORE UPDATE ON public.ai_quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
