
ALTER TABLE public.user_exam_selection
  ADD COLUMN IF NOT EXISTS target_year INTEGER,
  ADD COLUMN IF NOT EXISTS target_date DATE,
  ADD COLUMN IF NOT EXISTS daily_hours NUMERIC(4,1),
  ADD COLUMN IF NOT EXISTS preferred_language TEXT,
  ADD COLUMN IF NOT EXISTS current_phase TEXT,
  ADD COLUMN IF NOT EXISTS preparation_level TEXT,
  ADD COLUMN IF NOT EXISTS learning_style TEXT,
  ADD COLUMN IF NOT EXISTS strategy_key TEXT,
  ADD COLUMN IF NOT EXISTS current_subject_id UUID REFERENCES public.exam_subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_chapter_id UUID REFERENCES public.exam_chapters(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_topic_id   UUID REFERENCES public.exam_topics(id)   ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS user_exam_selection_touch_updated_at ON public.user_exam_selection;
CREATE TRIGGER user_exam_selection_touch_updated_at
  BEFORE UPDATE ON public.user_exam_selection
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
