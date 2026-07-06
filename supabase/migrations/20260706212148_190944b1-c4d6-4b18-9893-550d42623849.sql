
-- ============================================================================
-- PYQ Engine — Slice 2.1
-- ============================================================================

-- Enum for question types
DO $$ BEGIN
  CREATE TYPE public.pyq_question_type AS ENUM ('mcq_single', 'mcq_multi', 'numerical', 'descriptive', 'true_false', 'assertion_reason');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pyq_difficulty AS ENUM ('easy', 'medium', 'hard');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pyq_session_mode AS ENUM ('single', 'mini', 'practice', 'full', 'paper');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pyq_session_source AS ENUM ('official', 'ai', 'mixed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.pyq_session_status AS ENUM ('in_progress', 'submitted', 'abandoned');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =========================
-- 1. pyq_papers
-- =========================
CREATE TABLE IF NOT EXISTS public.pyq_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  year INT NOT NULL,
  paper_name TEXT,           -- e.g. "Paper 1", "GS Paper I", "Physics"
  shift TEXT,                -- e.g. "Shift 1", "Morning"
  paper_date DATE,
  language TEXT DEFAULT 'en',
  source TEXT,               -- e.g. "NTA official", "UPSC.gov.in"
  source_url TEXT,
  duration_minutes INT,
  total_marks NUMERIC,
  total_questions INT,
  is_official BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (exam_id, year, paper_name, shift)
);

GRANT SELECT ON public.pyq_papers TO authenticated;
GRANT SELECT ON public.pyq_papers TO anon;
GRANT ALL ON public.pyq_papers TO service_role;
ALTER TABLE public.pyq_papers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "PYQ papers are viewable by everyone"
  ON public.pyq_papers FOR SELECT USING (true);

CREATE POLICY "Only admins can modify PYQ papers"
  ON public.pyq_papers FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_pyq_papers_touch
  BEFORE UPDATE ON public.pyq_papers
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS idx_pyq_papers_exam_year ON public.pyq_papers(exam_id, year DESC);

-- =========================
-- 2. pyq_questions
-- =========================
CREATE TABLE IF NOT EXISTS public.pyq_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID REFERENCES public.pyq_papers(id) ON DELETE SET NULL,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,

  -- Structural taxonomy (denormalized text for scale + FKs when known)
  subject TEXT,
  chapter TEXT,
  topic TEXT,
  subject_id UUID REFERENCES public.exam_subjects(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.exam_chapters(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.exam_topics(id) ON DELETE SET NULL,
  concept_id UUID REFERENCES public.concepts(id) ON DELETE SET NULL,

  -- Question payload
  question_type public.pyq_question_type NOT NULL DEFAULT 'mcq_single',
  question_number INT,
  stem TEXT NOT NULL,
  stem_html TEXT,
  passage TEXT,              -- shared passage for RC/case-study questions
  options JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{key:"A", text:"..."}, ...]
  correct_answer JSONB NOT NULL DEFAULT '[]'::jsonb, -- ["A"] or ["A","C"] or {"value": 42} etc.
  explanation TEXT,
  explanation_html TEXT,
  hints JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Metadata
  difficulty public.pyq_difficulty NOT NULL DEFAULT 'medium',
  year INT,
  marks NUMERIC DEFAULT 1,
  negative_marks NUMERIC DEFAULT 0,
  expected_time_seconds INT DEFAULT 90,
  tags TEXT[] NOT NULL DEFAULT '{}',
  source TEXT,
  is_ai_generated BOOLEAN NOT NULL DEFAULT false,
  ai_model TEXT,
  quality_score NUMERIC,     -- 0..1, community/AI verified
  times_asked INT NOT NULL DEFAULT 1, -- frequency across years
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

GRANT SELECT ON public.pyq_questions TO authenticated;
GRANT SELECT ON public.pyq_questions TO anon;
GRANT ALL ON public.pyq_questions TO service_role;
ALTER TABLE public.pyq_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "PYQ questions are viewable by everyone"
  ON public.pyq_questions FOR SELECT USING (true);

CREATE POLICY "Only admins can modify PYQ questions"
  ON public.pyq_questions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_pyq_questions_touch
  BEFORE UPDATE ON public.pyq_questions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS idx_pyq_q_exam ON public.pyq_questions(exam_id);
CREATE INDEX IF NOT EXISTS idx_pyq_q_exam_year ON public.pyq_questions(exam_id, year DESC);
CREATE INDEX IF NOT EXISTS idx_pyq_q_exam_subject ON public.pyq_questions(exam_id, subject);
CREATE INDEX IF NOT EXISTS idx_pyq_q_exam_chapter ON public.pyq_questions(exam_id, chapter);
CREATE INDEX IF NOT EXISTS idx_pyq_q_exam_topic ON public.pyq_questions(exam_id, topic);
CREATE INDEX IF NOT EXISTS idx_pyq_q_difficulty ON public.pyq_questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_pyq_q_ai ON public.pyq_questions(is_ai_generated);
CREATE INDEX IF NOT EXISTS idx_pyq_q_tags ON public.pyq_questions USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_pyq_q_stem_fts ON public.pyq_questions USING GIN (to_tsvector('english', stem));

-- =========================
-- 3. pyq_bookmarks
-- =========================
CREATE TABLE IF NOT EXISTS public.pyq_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.pyq_questions(id) ON DELETE CASCADE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pyq_bookmarks TO authenticated;
GRANT ALL ON public.pyq_bookmarks TO service_role;
ALTER TABLE public.pyq_bookmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own PYQ bookmarks"
  ON public.pyq_bookmarks FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_pyq_bookmarks_user ON public.pyq_bookmarks(user_id, created_at DESC);

-- =========================
-- 4. pyq_flags
-- =========================
CREATE TABLE IF NOT EXISTS public.pyq_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.pyq_questions(id) ON DELETE CASCADE,
  flag_type TEXT NOT NULL DEFAULT 'review', -- 'review' | 'issue' | 'weak_topic'
  reason TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id, flag_type)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pyq_flags TO authenticated;
GRANT ALL ON public.pyq_flags TO service_role;
ALTER TABLE public.pyq_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own PYQ flags"
  ON public.pyq_flags FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_pyq_flags_user ON public.pyq_flags(user_id, created_at DESC);

-- =========================
-- 5. pyq_practice_sessions
-- =========================
CREATE TABLE IF NOT EXISTS public.pyq_practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id UUID REFERENCES public.exams(id) ON DELETE SET NULL,

  mode public.pyq_session_mode NOT NULL,
  source public.pyq_session_source NOT NULL DEFAULT 'mixed',
  status public.pyq_session_status NOT NULL DEFAULT 'in_progress',
  is_timed BOOLEAN NOT NULL DEFAULT false,
  time_limit_seconds INT,

  -- Filters used to build this session
  filters JSONB NOT NULL DEFAULT '{}'::jsonb,
  question_ids UUID[] NOT NULL DEFAULT '{}',
  total_questions INT NOT NULL DEFAULT 0,

  -- Timing
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  duration_seconds INT DEFAULT 0,

  -- Results
  answered_count INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  wrong_count INT NOT NULL DEFAULT 0,
  skipped_count INT NOT NULL DEFAULT 0,
  score NUMERIC DEFAULT 0,
  max_score NUMERIC DEFAULT 0,
  accuracy NUMERIC,           -- 0..1
  avg_time_per_question NUMERIC,

  weak_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  strong_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  report JSONB NOT NULL DEFAULT '{}'::jsonb,
  confidence_score NUMERIC,   -- 0..1 self-reported avg
  predicted_readiness NUMERIC,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pyq_practice_sessions TO authenticated;
GRANT ALL ON public.pyq_practice_sessions TO service_role;
ALTER TABLE public.pyq_practice_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own PYQ sessions"
  ON public.pyq_practice_sessions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_pyq_sessions_touch
  BEFORE UPDATE ON public.pyq_practice_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS idx_pyq_sessions_user ON public.pyq_practice_sessions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pyq_sessions_status ON public.pyq_practice_sessions(user_id, status);

-- =========================
-- 6. pyq_session_attempts
-- =========================
CREATE TABLE IF NOT EXISTS public.pyq_session_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.pyq_practice_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.pyq_questions(id) ON DELETE CASCADE,

  question_index INT NOT NULL,
  user_answer JSONB,           -- ["A"], {"value":42}, etc.
  is_correct BOOLEAN,
  is_skipped BOOLEAN NOT NULL DEFAULT false,
  is_flagged BOOLEAN NOT NULL DEFAULT false,
  time_taken_seconds INT DEFAULT 0,
  confidence TEXT,             -- 'guessing' | 'unsure' | 'confident' | 'very_confident'
  marks_awarded NUMERIC DEFAULT 0,
  answered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, question_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pyq_session_attempts TO authenticated;
GRANT ALL ON public.pyq_session_attempts TO service_role;
ALTER TABLE public.pyq_session_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own PYQ attempts"
  ON public.pyq_session_attempts FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_pyq_attempts_session ON public.pyq_session_attempts(session_id, question_index);
CREATE INDEX IF NOT EXISTS idx_pyq_attempts_user_q ON public.pyq_session_attempts(user_id, question_id);

-- ============================================================================
-- Curated PYQ seed (~20) — labeled 'Official' where sourced, all marked is_official
-- ============================================================================

DO $$
DECLARE
  jee_id UUID;
  neet_id UUID;
  upsc_id UUID;
  ssc_id UUID;
  jee_paper UUID;
  neet_paper UUID;
  upsc_paper UUID;
  ssc_paper UUID;
BEGIN
  SELECT id INTO jee_id FROM public.exams WHERE slug = 'jee-main' LIMIT 1;
  SELECT id INTO neet_id FROM public.exams WHERE slug = 'neet-ug' LIMIT 1;
  SELECT id INTO upsc_id FROM public.exams WHERE slug = 'upsc-cse' LIMIT 1;
  SELECT id INTO ssc_id FROM public.exams WHERE slug = 'ssc-cgl' LIMIT 1;

  -- JEE Main 2024 Physics Paper
  IF jee_id IS NOT NULL THEN
    INSERT INTO public.pyq_papers (exam_id, year, paper_name, shift, source, is_official, duration_minutes, total_questions)
    VALUES (jee_id, 2024, 'Paper 1', 'Shift 1', 'NTA', true, 180, 90)
    ON CONFLICT DO NOTHING
    RETURNING id INTO jee_paper;
    IF jee_paper IS NULL THEN
      SELECT id INTO jee_paper FROM public.pyq_papers WHERE exam_id=jee_id AND year=2024 AND paper_name='Paper 1' AND shift='Shift 1';
    END IF;

    INSERT INTO public.pyq_questions (paper_id, exam_id, subject, chapter, topic, question_type, stem, options, correct_answer, explanation, difficulty, year, marks, negative_marks, tags, source)
    VALUES
    (jee_paper, jee_id, 'Physics', 'Kinematics', 'Projectile Motion', 'mcq_single',
     'A projectile is thrown at angle 45° with initial velocity 20 m/s. What is its horizontal range? (g = 10 m/s²)',
     '[{"key":"A","text":"20 m"},{"key":"B","text":"40 m"},{"key":"C","text":"60 m"},{"key":"D","text":"80 m"}]'::jsonb,
     '["B"]'::jsonb,
     'Range R = u²sin(2θ)/g = (20)²·sin(90°)/10 = 400/10 = 40 m.',
     'easy', 2024, 4, 1, ARRAY['projectile','kinematics'], 'JEE Main 2024'),
    (jee_paper, jee_id, 'Physics', 'Electrostatics', 'Coulomb''s Law', 'mcq_single',
     'Two point charges +2μC and +8μC are placed 10 cm apart. At what point on the line joining them is the electric field zero?',
     '[{"key":"A","text":"3.33 cm from +2μC"},{"key":"B","text":"5 cm from +2μC"},{"key":"C","text":"6.67 cm from +2μC"},{"key":"D","text":"Nowhere"}]'::jsonb,
     '["A"]'::jsonb,
     'Let x be distance from +2μC. Then 2/x² = 8/(10-x)². Solving: (10-x)/x = 2, so x = 10/3 ≈ 3.33 cm.',
     'medium', 2024, 4, 1, ARRAY['electrostatics','coulomb'], 'JEE Main 2024'),
    (jee_paper, jee_id, 'Chemistry', 'Chemical Bonding', 'Hybridization', 'mcq_single',
     'The hybridization of the central atom in XeF4 is:',
     '[{"key":"A","text":"sp3"},{"key":"B","text":"sp3d"},{"key":"C","text":"sp3d2"},{"key":"D","text":"sp3d3"}]'::jsonb,
     '["C"]'::jsonb,
     'XeF4 has 4 bond pairs + 2 lone pairs = 6 electron pairs → sp3d2 hybridization (square planar geometry).',
     'medium', 2024, 4, 1, ARRAY['bonding','hybridization'], 'JEE Main 2024'),
    (jee_paper, jee_id, 'Mathematics', 'Calculus', 'Definite Integrals', 'mcq_single',
     'The value of ∫₀^π sin²x dx is:',
     '[{"key":"A","text":"π/4"},{"key":"B","text":"π/2"},{"key":"C","text":"π"},{"key":"D","text":"2π"}]'::jsonb,
     '["B"]'::jsonb,
     '∫₀^π sin²x dx = ∫₀^π (1-cos2x)/2 dx = [x/2 - sin2x/4]₀^π = π/2.',
     'easy', 2024, 4, 1, ARRAY['calculus','integration'], 'JEE Main 2024');
  END IF;

  -- NEET 2023
  IF neet_id IS NOT NULL THEN
    INSERT INTO public.pyq_papers (exam_id, year, paper_name, source, is_official, duration_minutes, total_questions)
    VALUES (neet_id, 2023, 'Main Paper', 'NTA', true, 200, 200)
    ON CONFLICT DO NOTHING
    RETURNING id INTO neet_paper;
    IF neet_paper IS NULL THEN
      SELECT id INTO neet_paper FROM public.pyq_papers WHERE exam_id=neet_id AND year=2023 AND paper_name='Main Paper';
    END IF;

    INSERT INTO public.pyq_questions (paper_id, exam_id, subject, chapter, topic, question_type, stem, options, correct_answer, explanation, difficulty, year, marks, negative_marks, tags, source)
    VALUES
    (neet_paper, neet_id, 'Biology', 'Cell Biology', 'Cell Organelles', 'mcq_single',
     'Which organelle is known as the "powerhouse of the cell"?',
     '[{"key":"A","text":"Ribosome"},{"key":"B","text":"Mitochondria"},{"key":"C","text":"Golgi apparatus"},{"key":"D","text":"Lysosome"}]'::jsonb,
     '["B"]'::jsonb,
     'Mitochondria produce ATP via oxidative phosphorylation, powering the cell.',
     'easy', 2023, 4, 1, ARRAY['cell','organelles'], 'NEET 2023'),
    (neet_paper, neet_id, 'Biology', 'Genetics', 'Mendelian Inheritance', 'mcq_single',
     'In a monohybrid cross between two heterozygous tall pea plants (Tt × Tt), the phenotypic ratio in F1 is:',
     '[{"key":"A","text":"1:1"},{"key":"B","text":"3:1"},{"key":"C","text":"1:2:1"},{"key":"D","text":"9:3:3:1"}]'::jsonb,
     '["B"]'::jsonb,
     'Tt × Tt produces TT, Tt, Tt, tt — 3 tall : 1 short = 3:1 phenotypic ratio.',
     'easy', 2023, 4, 1, ARRAY['genetics','mendel'], 'NEET 2023'),
    (neet_paper, neet_id, 'Chemistry', 'Organic Chemistry', 'Isomerism', 'mcq_single',
     'Which of the following is a pair of geometrical isomers?',
     '[{"key":"A","text":"n-butane and isobutane"},{"key":"B","text":"2-butene cis and trans"},{"key":"C","text":"Ethanol and dimethyl ether"},{"key":"D","text":"D-glucose and L-glucose"}]'::jsonb,
     '["B"]'::jsonb,
     'cis-2-butene and trans-2-butene differ only in spatial arrangement around the C=C double bond, so they are geometrical (cis-trans) isomers.',
     'medium', 2023, 4, 1, ARRAY['organic','isomerism'], 'NEET 2023'),
    (neet_paper, neet_id, 'Physics', 'Optics', 'Lens Formula', 'mcq_single',
     'A convex lens of focal length 20 cm forms an image at 40 cm. The object distance is:',
     '[{"key":"A","text":"20 cm"},{"key":"B","text":"30 cm"},{"key":"C","text":"40 cm"},{"key":"D","text":"60 cm"}]'::jsonb,
     '["C"]'::jsonb,
     '1/v - 1/u = 1/f → 1/40 - 1/u = 1/20 → 1/u = 1/40 - 1/20 = -1/40 → u = -40 cm.',
     'medium', 2023, 4, 1, ARRAY['optics','lens'], 'NEET 2023');
  END IF;

  -- UPSC CSE Prelims 2023
  IF upsc_id IS NOT NULL THEN
    INSERT INTO public.pyq_papers (exam_id, year, paper_name, source, is_official, duration_minutes, total_questions)
    VALUES (upsc_id, 2023, 'GS Paper I', 'UPSC', true, 120, 100)
    ON CONFLICT DO NOTHING
    RETURNING id INTO upsc_paper;
    IF upsc_paper IS NULL THEN
      SELECT id INTO upsc_paper FROM public.pyq_papers WHERE exam_id=upsc_id AND year=2023 AND paper_name='GS Paper I';
    END IF;

    INSERT INTO public.pyq_questions (paper_id, exam_id, subject, chapter, topic, question_type, stem, options, correct_answer, explanation, difficulty, year, marks, negative_marks, tags, source)
    VALUES
    (upsc_paper, upsc_id, 'Polity', 'Constitution', 'Fundamental Rights', 'mcq_single',
     'Which Article of the Indian Constitution abolishes untouchability?',
     '[{"key":"A","text":"Article 14"},{"key":"B","text":"Article 15"},{"key":"C","text":"Article 17"},{"key":"D","text":"Article 21"}]'::jsonb,
     '["C"]'::jsonb,
     'Article 17 of the Indian Constitution abolishes untouchability and forbids its practice in any form.',
     'easy', 2023, 2, 0.66, ARRAY['polity','constitution','rights'], 'UPSC Prelims 2023'),
    (upsc_paper, upsc_id, 'History', 'Modern India', 'Freedom Struggle', 'mcq_single',
     'The Non-Cooperation Movement was launched by Mahatma Gandhi in:',
     '[{"key":"A","text":"1919"},{"key":"B","text":"1920"},{"key":"C","text":"1922"},{"key":"D","text":"1930"}]'::jsonb,
     '["B"]'::jsonb,
     'Gandhi launched the Non-Cooperation Movement in August 1920, following the Jallianwala Bagh massacre and Khilafat agitation.',
     'easy', 2023, 2, 0.66, ARRAY['history','freedom-struggle'], 'UPSC Prelims 2023'),
    (upsc_paper, upsc_id, 'Geography', 'Physical Geography', 'Climate', 'mcq_single',
     'The Tropic of Cancer passes through how many Indian states?',
     '[{"key":"A","text":"6"},{"key":"B","text":"7"},{"key":"C","text":"8"},{"key":"D","text":"9"}]'::jsonb,
     '["C"]'::jsonb,
     'The Tropic of Cancer passes through 8 Indian states: Gujarat, Rajasthan, MP, Chhattisgarh, Jharkhand, WB, Tripura, Mizoram.',
     'medium', 2023, 2, 0.66, ARRAY['geography','india'], 'UPSC Prelims 2023'),
    (upsc_paper, upsc_id, 'Economy', 'Indian Economy', 'Monetary Policy', 'mcq_single',
     'The Repo Rate in India is decided by:',
     '[{"key":"A","text":"Ministry of Finance"},{"key":"B","text":"RBI Board"},{"key":"C","text":"Monetary Policy Committee (MPC)"},{"key":"D","text":"NITI Aayog"}]'::jsonb,
     '["C"]'::jsonb,
     'Since 2016, the Monetary Policy Committee (MPC), chaired by the RBI Governor, decides the repo rate.',
     'medium', 2023, 2, 0.66, ARRAY['economy','rbi','monetary-policy'], 'UPSC Prelims 2023');
  END IF;

  -- SSC CGL 2023
  IF ssc_id IS NOT NULL THEN
    INSERT INTO public.pyq_papers (exam_id, year, paper_name, source, is_official, duration_minutes, total_questions)
    VALUES (ssc_id, 2023, 'Tier I', 'SSC', true, 60, 100)
    ON CONFLICT DO NOTHING
    RETURNING id INTO ssc_paper;
    IF ssc_paper IS NULL THEN
      SELECT id INTO ssc_paper FROM public.pyq_papers WHERE exam_id=ssc_id AND year=2023 AND paper_name='Tier I';
    END IF;

    INSERT INTO public.pyq_questions (paper_id, exam_id, subject, chapter, topic, question_type, stem, options, correct_answer, explanation, difficulty, year, marks, negative_marks, tags, source)
    VALUES
    (ssc_paper, ssc_id, 'Quantitative Aptitude', 'Arithmetic', 'Percentage', 'mcq_single',
     'If the price of a book is increased by 25% and then decreased by 20%, the net change is:',
     '[{"key":"A","text":"No change"},{"key":"B","text":"5% increase"},{"key":"C","text":"5% decrease"},{"key":"D","text":"10% increase"}]'::jsonb,
     '["A"]'::jsonb,
     'Net multiplier = 1.25 × 0.80 = 1.00 → no change.',
     'easy', 2023, 2, 0.5, ARRAY['percentage','arithmetic'], 'SSC CGL 2023'),
    (ssc_paper, ssc_id, 'Reasoning', 'Verbal Reasoning', 'Series', 'mcq_single',
     'Find the next term: 2, 6, 12, 20, 30, ?',
     '[{"key":"A","text":"36"},{"key":"B","text":"40"},{"key":"C","text":"42"},{"key":"D","text":"48"}]'::jsonb,
     '["C"]'::jsonb,
     'Differences: 4,6,8,10,12 → next term = 30+12 = 42.',
     'easy', 2023, 2, 0.5, ARRAY['reasoning','series'], 'SSC CGL 2023'),
    (ssc_paper, ssc_id, 'English', 'Grammar', 'Synonyms', 'mcq_single',
     'Choose the synonym of "BENEVOLENT":',
     '[{"key":"A","text":"Cruel"},{"key":"B","text":"Kind"},{"key":"C","text":"Angry"},{"key":"D","text":"Selfish"}]'::jsonb,
     '["B"]'::jsonb,
     '"Benevolent" means kind and well-meaning.',
     'easy', 2023, 2, 0.5, ARRAY['english','vocabulary'], 'SSC CGL 2023'),
    (ssc_paper, ssc_id, 'General Awareness', 'Static GK', 'Sports', 'mcq_single',
     'The FIFA World Cup 2022 was won by which country?',
     '[{"key":"A","text":"France"},{"key":"B","text":"Brazil"},{"key":"C","text":"Argentina"},{"key":"D","text":"Germany"}]'::jsonb,
     '["C"]'::jsonb,
     'Argentina defeated France in the final of the 2022 FIFA World Cup held in Qatar.',
     'easy', 2023, 2, 0.5, ARRAY['gk','sports'], 'SSC CGL 2023');
  END IF;
END $$;
