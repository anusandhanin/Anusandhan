
-- =========================================================
-- exam_cutoffs
-- =========================================================
CREATE TABLE public.exam_cutoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  year INT NOT NULL,
  category TEXT NOT NULL,
  stage TEXT,
  cutoff_marks NUMERIC,
  cutoff_percentile NUMERIC,
  total_vacancies INT,
  notes TEXT,
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_exam_cutoffs_exam_year ON public.exam_cutoffs(exam_id, year DESC);
GRANT SELECT ON public.exam_cutoffs TO anon, authenticated;
GRANT ALL ON public.exam_cutoffs TO service_role;
ALTER TABLE public.exam_cutoffs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view cutoffs" ON public.exam_cutoffs FOR SELECT USING (true);
CREATE POLICY "Admins manage cutoffs" ON public.exam_cutoffs FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_exam_cutoffs_updated BEFORE UPDATE ON public.exam_cutoffs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- exam_vacancies
-- =========================================================
CREATE TABLE public.exam_vacancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  year INT NOT NULL,
  category TEXT NOT NULL,
  post_name TEXT,
  vacancy_count INT NOT NULL DEFAULT 0,
  salary_min NUMERIC,
  salary_max NUMERIC,
  notes TEXT,
  source TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_exam_vacancies_exam_year ON public.exam_vacancies(exam_id, year DESC);
GRANT SELECT ON public.exam_vacancies TO anon, authenticated;
GRANT ALL ON public.exam_vacancies TO service_role;
ALTER TABLE public.exam_vacancies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view vacancies" ON public.exam_vacancies FOR SELECT USING (true);
CREATE POLICY "Admins manage vacancies" ON public.exam_vacancies FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_exam_vacancies_updated BEFORE UPDATE ON public.exam_vacancies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- exam_eligibility_rules
-- =========================================================
CREATE TABLE public.exam_eligibility_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  rule_type TEXT NOT NULL,
  criteria JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  priority INT NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_exam_eligibility_exam ON public.exam_eligibility_rules(exam_id, priority);
GRANT SELECT ON public.exam_eligibility_rules TO anon, authenticated;
GRANT ALL ON public.exam_eligibility_rules TO service_role;
ALTER TABLE public.exam_eligibility_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view eligibility rules" ON public.exam_eligibility_rules FOR SELECT USING (true);
CREATE POLICY "Admins manage eligibility rules" ON public.exam_eligibility_rules FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_exam_eligibility_updated BEFORE UPDATE ON public.exam_eligibility_rules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- exam_roadmap_milestones
-- =========================================================
CREATE TABLE public.exam_roadmap_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  description TEXT,
  typical_duration_days INT,
  resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_exam_roadmap_exam ON public.exam_roadmap_milestones(exam_id, sort_order);
GRANT SELECT ON public.exam_roadmap_milestones TO anon, authenticated;
GRANT ALL ON public.exam_roadmap_milestones TO service_role;
ALTER TABLE public.exam_roadmap_milestones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view roadmap milestones" ON public.exam_roadmap_milestones FOR SELECT USING (true);
CREATE POLICY "Admins manage roadmap milestones" ON public.exam_roadmap_milestones FOR ALL
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER trg_exam_roadmap_updated BEFORE UPDATE ON public.exam_roadmap_milestones
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- exam_bookmarks
-- =========================================================
CREATE TABLE public.exam_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL,
  item_ref UUID,
  label TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, exam_id, item_type, item_ref)
);
CREATE INDEX idx_exam_bookmarks_user ON public.exam_bookmarks(user_id, exam_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_bookmarks TO authenticated;
GRANT ALL ON public.exam_bookmarks TO service_role;
ALTER TABLE public.exam_bookmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own bookmarks" ON public.exam_bookmarks FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_exam_bookmarks_updated BEFORE UPDATE ON public.exam_bookmarks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- Extend exam_notifications
-- =========================================================
ALTER TABLE public.exam_notifications
  ADD COLUMN IF NOT EXISTS ai_summary TEXT,
  ADD COLUMN IF NOT EXISTS impact TEXT,
  ADD COLUMN IF NOT EXISTS priority INT NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS deadline TIMESTAMPTZ;
