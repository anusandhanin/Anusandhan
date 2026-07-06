
-- ============================================================
-- Exam Studio: catalog schema
-- ============================================================

CREATE TABLE public.exam_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.exam_categories TO anon, authenticated;
GRANT ALL ON public.exam_categories TO service_role;
ALTER TABLE public.exam_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exam categories are public" ON public.exam_categories FOR SELECT USING (true);

CREATE TABLE public.exams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES public.exam_categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT,
  authority TEXT,
  official_url TEXT,
  overview JSONB NOT NULL DEFAULT '{}'::jsonb,
  eligibility JSONB NOT NULL DEFAULT '{}'::jsonb,
  pattern JSONB NOT NULL DEFAULT '{}'::jsonb,
  strategy JSONB NOT NULL DEFAULT '{}'::jsonb,
  tags TEXT[] NOT NULL DEFAULT '{}',
  featured BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX exams_category_idx ON public.exams(category_id);
GRANT SELECT ON public.exams TO anon, authenticated;
GRANT ALL ON public.exams TO service_role;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exams are public" ON public.exams FOR SELECT USING (true);
CREATE TRIGGER exams_touch_updated_at BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.exam_subjects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  weightage NUMERIC,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX exam_subjects_exam_idx ON public.exam_subjects(exam_id);
GRANT SELECT ON public.exam_subjects TO anon, authenticated;
GRANT ALL ON public.exam_subjects TO service_role;
ALTER TABLE public.exam_subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exam subjects are public" ON public.exam_subjects FOR SELECT USING (true);

CREATE TABLE public.exam_chapters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_id UUID NOT NULL REFERENCES public.exam_subjects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  weightage NUMERIC,
  importance INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX exam_chapters_subject_idx ON public.exam_chapters(subject_id);
GRANT SELECT ON public.exam_chapters TO anon, authenticated;
GRANT ALL ON public.exam_chapters TO service_role;
ALTER TABLE public.exam_chapters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exam chapters are public" ON public.exam_chapters FOR SELECT USING (true);

CREATE TABLE public.exam_topics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chapter_id UUID NOT NULL REFERENCES public.exam_chapters(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX exam_topics_chapter_idx ON public.exam_topics(chapter_id);
GRANT SELECT ON public.exam_topics TO anon, authenticated;
GRANT ALL ON public.exam_topics TO service_role;
ALTER TABLE public.exam_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Exam topics are public" ON public.exam_topics FOR SELECT USING (true);

-- ============================================================
-- User selection (single active exam per user)
-- ============================================================

CREATE TABLE public.user_exam_selection (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  selected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_exam_selection TO authenticated;
GRANT ALL ON public.user_exam_selection TO service_role;
ALTER TABLE public.user_exam_selection ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own exam selection" ON public.user_exam_selection
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users write own exam selection" ON public.user_exam_selection
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own exam selection" ON public.user_exam_selection
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own exam selection" ON public.user_exam_selection
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER user_exam_selection_touch_updated_at BEFORE UPDATE ON public.user_exam_selection
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============================================================
-- Seed: categories
-- ============================================================
INSERT INTO public.exam_categories (slug, name, description, icon, sort_order) VALUES
  ('engineering',  'Engineering',        'JEE, GATE and engineering entrance exams',           'cpu',           10),
  ('medical',      'Medical',            'NEET UG and medical entrance exams',                  'stethoscope',   20),
  ('government',   'Government',         'UPSC, SSC, Railway, Banking and central govt exams',  'landmark',      30),
  ('rajasthan',    'Rajasthan',          'RPSC, REET, Patwari and Rajasthan state exams',       'map-pin',       40),
  ('university',   'University',         'CUET, CAT, CLAT, UGC NET and university exams',       'graduation-cap',50),
  ('school',       'School Education',   'CBSE, ICSE and state board exams',                    'book-open',     60);

-- ============================================================
-- Seed: six starter exams with realistic overview + pattern + syllabus
-- ============================================================
WITH
  eng AS (SELECT id FROM public.exam_categories WHERE slug='engineering'),
  med AS (SELECT id FROM public.exam_categories WHERE slug='medical'),
  gov AS (SELECT id FROM public.exam_categories WHERE slug='government'),
  raj AS (SELECT id FROM public.exam_categories WHERE slug='rajasthan'),
  uni AS (SELECT id FROM public.exam_categories WHERE slug='university')
INSERT INTO public.exams (category_id, slug, name, short_name, authority, official_url, overview, eligibility, pattern, strategy, tags, featured, sort_order) VALUES
  ((SELECT id FROM eng), 'jee-main', 'JEE Main', 'JEE Main', 'National Testing Agency (NTA)', 'https://jeemain.nta.nic.in',
    jsonb_build_object('summary','India''s primary undergraduate engineering entrance for NITs, IIITs and CFTIs, and the qualifying stage for JEE Advanced.','mode','Computer-based test','sessions','Two attempts per year (January & April)','languages',ARRAY['English','Hindi','Assamese','Bengali','Gujarati','Kannada','Malayalam','Marathi','Odia','Punjabi','Tamil','Telugu','Urdu']),
    jsonb_build_object('qualification','Class 12 with Physics, Chemistry, Mathematics','age','No upper age limit','attempts','3 consecutive years'),
    jsonb_build_object('papers',jsonb_build_array(jsonb_build_object('name','Paper 1 (B.E./B.Tech)','questions',75,'marks',300,'duration_minutes',180,'sections',jsonb_build_array('Physics — 25 Q','Chemistry — 25 Q','Mathematics — 25 Q'))),'marking',jsonb_build_object('correct',4,'incorrect',-1,'unattempted',0),'medium','English/Hindi/regional'),
    jsonb_build_object('focus','Concept clarity + speed. NCERT for Chemistry, PYQs for pattern.','daily_hours','5-7'),
    ARRAY['engineering','undergraduate','pcm'], true, 10),

  ((SELECT id FROM med), 'neet-ug', 'NEET UG', 'NEET UG', 'National Testing Agency (NTA)', 'https://neet.nta.nic.in',
    jsonb_build_object('summary','The single national entrance for undergraduate medical (MBBS/BDS/AYUSH) programs across India.','mode','Pen-and-paper','sessions','Once per year (May)','languages',ARRAY['English','Hindi','13 regional languages']),
    jsonb_build_object('qualification','Class 12 with Physics, Chemistry, Biology','age','17 years minimum','attempts','No limit'),
    jsonb_build_object('papers',jsonb_build_array(jsonb_build_object('name','NEET UG','questions',200,'marks',720,'duration_minutes',200,'sections',jsonb_build_array('Physics — 45 Q','Chemistry — 45 Q','Botany — 45 Q','Zoology — 45 Q','20 optional per subject'))),'marking',jsonb_build_object('correct',4,'incorrect',-1,'unattempted',0),'medium','English/Hindi/regional'),
    jsonb_build_object('focus','NCERT is the bible for Biology. Physics needs numerical practice.','daily_hours','6-8'),
    ARRAY['medical','undergraduate','pcb'], true, 10),

  ((SELECT id FROM gov), 'upsc-cse', 'UPSC Civil Services Examination', 'UPSC CSE', 'Union Public Service Commission', 'https://upsc.gov.in',
    jsonb_build_object('summary','Recruits India''s IAS, IPS, IFS and other central civil services officers through Prelims, Mains and Interview.','mode','Prelims: OMR; Mains: descriptive','sessions','Once per year','languages',ARRAY['English','Hindi']),
    jsonb_build_object('qualification','Graduation in any discipline','age','21-32 (relaxations apply)','attempts','6 (General)'),
    jsonb_build_object('papers',jsonb_build_array(jsonb_build_object('name','Prelims - GS Paper 1','questions',100,'marks',200,'duration_minutes',120),jsonb_build_object('name','Prelims - CSAT','questions',80,'marks',200,'duration_minutes',120,'note','Qualifying, 33% required')),'marking',jsonb_build_object('correct',2,'incorrect',-0.66,'unattempted',0),'medium','English/Hindi'),
    jsonb_build_object('focus','Newspapers + NCERTs + one standard book per subject + PYQ analysis. Answer writing daily for Mains.','daily_hours','7-10'),
    ARRAY['government','civil-services','graduate'], true, 10),

  ((SELECT id FROM gov), 'ssc-cgl', 'SSC Combined Graduate Level (CGL)', 'SSC CGL', 'Staff Selection Commission', 'https://ssc.nic.in',
    jsonb_build_object('summary','Recruits Group B and C officers across central government ministries and departments.','mode','Computer-based','sessions','Once per year','languages',ARRAY['English','Hindi']),
    jsonb_build_object('qualification','Graduation','age','18-32','attempts','No fixed limit within age'),
    jsonb_build_object('papers',jsonb_build_array(jsonb_build_object('name','Tier 1','questions',100,'marks',200,'duration_minutes',60,'sections',jsonb_build_array('Reasoning','Quant','English','General Awareness'))),'marking',jsonb_build_object('correct',2,'incorrect',-0.5,'unattempted',0),'medium','English/Hindi'),
    jsonb_build_object('focus','Speed & accuracy on Quant + English vocabulary + daily current affairs.','daily_hours','4-6'),
    ARRAY['government','ssc','graduate'], false, 20),

  ((SELECT id FROM raj), 'rpsc-ras', 'RPSC RAS (State Services)', 'RAS', 'Rajasthan Public Service Commission', 'https://rpsc.rajasthan.gov.in',
    jsonb_build_object('summary','Rajasthan Administrative Services and allied posts under the Rajasthan Public Service Commission.','mode','Prelims: OMR; Mains: descriptive','sessions','Notified periodically','languages',ARRAY['English','Hindi']),
    jsonb_build_object('qualification','Graduation','age','21-40 (relaxations apply)','attempts','No fixed limit within age'),
    jsonb_build_object('papers',jsonb_build_array(jsonb_build_object('name','Prelims - General Knowledge & General Science','questions',150,'marks',200,'duration_minutes',180)),'marking',jsonb_build_object('correct',1.33,'incorrect',-0.33,'unattempted',0),'medium','English/Hindi'),
    jsonb_build_object('focus','Rajasthan-specific GK + polity + geography + culture + current affairs.','daily_hours','5-7'),
    ARRAY['rajasthan','state-services','graduate'], true, 10),

  ((SELECT id FROM uni), 'cuet-ug', 'CUET UG', 'CUET UG', 'National Testing Agency (NTA)', 'https://cuet.samarth.ac.in',
    jsonb_build_object('summary','Central University Entrance Test — single-window entry to undergraduate programs in 45+ central universities.','mode','Computer-based','sessions','Once per year','languages',ARRAY['English','Hindi','13 regional languages']),
    jsonb_build_object('qualification','Class 12','age','No age limit','attempts','No limit'),
    jsonb_build_object('papers',jsonb_build_array(jsonb_build_object('name','Language + Domain + General','questions','varies (per domain)','marks','varies','duration_minutes',45,'note','Per subject slot'))),
    jsonb_build_object('focus','Master Class 12 NCERT for chosen domain + practice general test.','daily_hours','3-5'),
    ARRAY['university','cuet','undergraduate'], false, 20);

-- ============================================================
-- Seed: syllabus subjects/chapters for JEE Main & NEET UG (starter tree)
-- ============================================================
DO $$
DECLARE
  jee_id UUID := (SELECT id FROM public.exams WHERE slug='jee-main');
  neet_id UUID := (SELECT id FROM public.exams WHERE slug='neet-ug');
  upsc_id UUID := (SELECT id FROM public.exams WHERE slug='upsc-cse');
  s UUID;
BEGIN
  -- JEE Main
  INSERT INTO public.exam_subjects (exam_id, name, weightage, sort_order) VALUES (jee_id, 'Physics', 33.3, 1) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, weightage, importance, sort_order) VALUES
    (s, 'Mechanics', 25, 5, 1),
    (s, 'Thermodynamics', 10, 4, 2),
    (s, 'Electrodynamics', 22, 5, 3),
    (s, 'Optics', 8, 3, 4),
    (s, 'Modern Physics', 15, 4, 5);
  INSERT INTO public.exam_subjects (exam_id, name, weightage, sort_order) VALUES (jee_id, 'Chemistry', 33.3, 2) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, weightage, importance, sort_order) VALUES
    (s, 'Physical Chemistry', 35, 5, 1),
    (s, 'Organic Chemistry', 35, 5, 2),
    (s, 'Inorganic Chemistry', 30, 4, 3);
  INSERT INTO public.exam_subjects (exam_id, name, weightage, sort_order) VALUES (jee_id, 'Mathematics', 33.3, 3) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, weightage, importance, sort_order) VALUES
    (s, 'Algebra', 25, 5, 1),
    (s, 'Calculus', 30, 5, 2),
    (s, 'Coordinate Geometry', 20, 4, 3),
    (s, 'Trigonometry', 10, 3, 4),
    (s, 'Vectors & 3D', 15, 4, 5);

  -- NEET UG
  INSERT INTO public.exam_subjects (exam_id, name, weightage, sort_order) VALUES (neet_id, 'Physics', 25, 1) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, importance, sort_order) VALUES
    (s, 'Mechanics', 5, 1),
    (s, 'Thermodynamics', 4, 2),
    (s, 'Electrostatics & Current', 5, 3),
    (s, 'Modern Physics', 4, 4);
  INSERT INTO public.exam_subjects (exam_id, name, weightage, sort_order) VALUES (neet_id, 'Chemistry', 25, 2) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, importance, sort_order) VALUES
    (s, 'Physical Chemistry', 5, 1),
    (s, 'Organic Chemistry', 5, 2),
    (s, 'Inorganic Chemistry', 4, 3);
  INSERT INTO public.exam_subjects (exam_id, name, weightage, sort_order) VALUES (neet_id, 'Biology', 50, 3) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, importance, sort_order) VALUES
    (s, 'Diversity in the Living World', 5, 1),
    (s, 'Cell Structure & Function', 5, 2),
    (s, 'Plant Physiology', 4, 3),
    (s, 'Human Physiology', 5, 4),
    (s, 'Genetics & Evolution', 5, 5),
    (s, 'Ecology & Environment', 4, 6);

  -- UPSC CSE (Prelims GS themes)
  INSERT INTO public.exam_subjects (exam_id, name, sort_order) VALUES (upsc_id, 'General Studies I (Prelims)', 1) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, importance, sort_order) VALUES
    (s, 'History & Culture of India', 5, 1),
    (s, 'Indian Polity & Governance', 5, 2),
    (s, 'Geography of India & World', 4, 3),
    (s, 'Economic & Social Development', 5, 4),
    (s, 'Environment & Ecology', 4, 5),
    (s, 'General Science', 3, 6),
    (s, 'Current Events of National & International Importance', 5, 7);
  INSERT INTO public.exam_subjects (exam_id, name, sort_order) VALUES (upsc_id, 'CSAT (Prelims - Qualifying)', 2) RETURNING id INTO s;
  INSERT INTO public.exam_chapters (subject_id, name, importance, sort_order) VALUES
    (s, 'Comprehension', 5, 1),
    (s, 'Logical Reasoning & Analytical Ability', 4, 2),
    (s, 'Basic Numeracy (Class X level)', 4, 3),
    (s, 'Decision Making', 3, 4);
END$$;
