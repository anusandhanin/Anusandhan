
-- 1) Extend exams catalog with source + owner for custom exams
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'official',
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.exams
  DROP CONSTRAINT IF EXISTS exams_source_check;
ALTER TABLE public.exams
  ADD CONSTRAINT exams_source_check CHECK (source IN ('official','custom'));

-- Replace the blanket public read policy with:
--   • official exams readable by everyone
--   • custom exams readable only by their creator
DROP POLICY IF EXISTS "Exams are public" ON public.exams;
CREATE POLICY "Official exams are public"
  ON public.exams FOR SELECT
  USING (source = 'official');
CREATE POLICY "Users read own custom exams"
  ON public.exams FOR SELECT
  TO authenticated
  USING (source = 'custom' AND created_by = auth.uid());
CREATE POLICY "Users create custom exams"
  ON public.exams FOR INSERT
  TO authenticated
  WITH CHECK (source = 'custom' AND created_by = auth.uid());
CREATE POLICY "Users update own custom exams"
  ON public.exams FOR UPDATE
  TO authenticated
  USING (source = 'custom' AND created_by = auth.uid())
  WITH CHECK (source = 'custom' AND created_by = auth.uid());
CREATE POLICY "Users delete own custom exams"
  ON public.exams FOR DELETE
  TO authenticated
  USING (source = 'custom' AND created_by = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.exams TO authenticated;
GRANT ALL ON public.exams TO service_role;

-- 2) Seed a "custom" category to host user-created exams
INSERT INTO public.exam_categories (slug, name, sort_order)
VALUES ('custom', 'Custom / Other', 999)
ON CONFLICT (slug) DO NOTHING;

-- 3) Seed major exams (idempotent by slug)
WITH cat AS (
  SELECT slug, id FROM public.exam_categories
)
INSERT INTO public.exams (category_id, slug, name, short_name, authority, sort_order, tags)
SELECT c.id, v.slug, v.name, v.short, v.authority, v.sort, v.tags
FROM (VALUES
  -- UPSC
  ('government','upsc-cds','UPSC Combined Defence Services','CDS','UPSC',11,ARRAY['upsc','defence']),
  ('government','upsc-nda','UPSC NDA & NA','NDA','UPSC',12,ARRAY['upsc','defence']),
  ('government','upsc-capf','UPSC CAPF (AC)','CAPF','UPSC',13,ARRAY['upsc','police']),
  ('government','upsc-ifs','UPSC Indian Forest Service','IFS','UPSC',14,ARRAY['upsc']),
  -- SSC
  ('government','ssc-chsl','SSC CHSL (10+2)','SSC CHSL','SSC',21,ARRAY['ssc']),
  ('government','ssc-mts','SSC Multi Tasking Staff','SSC MTS','SSC',22,ARRAY['ssc']),
  ('government','ssc-je','SSC Junior Engineer','SSC JE','SSC',23,ARRAY['ssc','engineering']),
  ('government','ssc-gd','SSC GD Constable','SSC GD','SSC',24,ARRAY['ssc','police']),
  ('government','ssc-steno','SSC Stenographer','SSC Steno','SSC',25,ARRAY['ssc']),
  ('government','ssc-cpo','SSC CPO (SI in Delhi Police & CAPF)','SSC CPO','SSC',26,ARRAY['ssc','police']),
  -- Banking
  ('government','ibps-po','IBPS PO','IBPS PO','IBPS',31,ARRAY['banking']),
  ('government','ibps-clerk','IBPS Clerk','IBPS Clerk','IBPS',32,ARRAY['banking']),
  ('government','sbi-po','SBI PO','SBI PO','SBI',33,ARRAY['banking']),
  ('government','sbi-clerk','SBI Clerk','SBI Clerk','SBI',34,ARRAY['banking']),
  ('government','rbi-grade-b','RBI Grade B','RBI Gr B','RBI',35,ARRAY['banking']),
  ('government','nabard-grade-a','NABARD Grade A','NABARD','NABARD',36,ARRAY['banking']),
  -- Railways
  ('government','rrb-ntpc','RRB NTPC','RRB NTPC','RRB',41,ARRAY['railways']),
  ('government','rrb-group-d','RRB Group D','RRB Gr D','RRB',42,ARRAY['railways']),
  ('government','rrb-je','RRB Junior Engineer','RRB JE','RRB',43,ARRAY['railways','engineering']),
  ('government','rrb-alp','RRB ALP','RRB ALP','RRB',44,ARRAY['railways']),
  -- Defence
  ('government','agniveer-army','Agniveer (Army)','Agniveer','Indian Army',51,ARRAY['defence']),
  ('government','afcat','AFCAT','AFCAT','IAF',52,ARRAY['defence']),
  ('government','indian-navy-ssr','Indian Navy SSR/AA','Navy SSR','Indian Navy',53,ARRAY['defence']),
  ('government','indian-airforce-x-y','Indian Air Force Group X/Y','IAF X/Y','IAF',54,ARRAY['defence']),
  -- Teaching
  ('government','ctet','CTET','CTET','CBSE',61,ARRAY['teaching']),
  ('government','uptet','UPTET','UPTET','UPBEB',62,ARRAY['teaching','state']),
  ('government','ugc-net','UGC NET','UGC NET','NTA',63,ARRAY['teaching','research']),
  -- Judiciary / Law / Finance
  ('government','clat','CLAT','CLAT','Consortium of NLUs',71,ARRAY['law']),
  ('government','ai-judiciary','Judicial Services (PCS-J)','PCS-J','State PSCs',72,ARRAY['law','judiciary']),
  ('government','ca-foundation','CA Foundation','CA Fdn','ICAI',73,ARRAY['finance']),
  ('government','cs-executive','CS Executive','CS Exec','ICSI',74,ARRAY['finance']),
  ('government','cma-foundation','CMA Foundation','CMA Fdn','ICMAI',75,ARRAY['finance']),
  -- State PSC
  ('government','uppsc-pcs','UPPSC PCS','UPPSC','UPPSC',81,ARRAY['state','psc']),
  ('government','bpsc','BPSC (Bihar PCS)','BPSC','BPSC',82,ARRAY['state','psc']),
  ('government','mpsc','MPSC (Maharashtra)','MPSC','MPSC',83,ARRAY['state','psc']),
  ('government','tnpsc-group-1','TNPSC Group 1','TNPSC 1','TNPSC',84,ARRAY['state','psc']),
  ('government','wbpsc','WBPSC','WBPSC','WBPSC',85,ARRAY['state','psc']),
  ('rajasthan','rpsc-jen','RPSC Junior Engineer','RPSC JEN','RPSC',91,ARRAY['state','engineering']),
  ('rajasthan','rajasthan-cet','Rajasthan CET','Raj CET','RSSB',92,ARRAY['state']),
  ('rajasthan','rpsc-2nd-grade','RPSC 2nd Grade Teacher','RPSC 2nd','RPSC',93,ARRAY['state','teaching']),
  -- Engineering / Medical / Management
  ('engineering','gate','GATE','GATE','IITs/IISc',101,ARRAY['engineering']),
  ('engineering','jee-advanced','JEE Advanced','JEE Adv','IITs',102,ARRAY['engineering']),
  ('medical','neet-pg','NEET PG','NEET PG','NBEMS',111,ARRAY['medical']),
  ('medical','aiims-pg','AIIMS PG','AIIMS PG','AIIMS',112,ARRAY['medical']),
  ('university','cat','CAT (Common Admission Test)','CAT','IIMs',121,ARRAY['management']),
  ('university','xat','XAT','XAT','XLRI',122,ARRAY['management'])
) AS v(cat_slug,slug,name,short,authority,sort,tags)
JOIN cat c ON c.slug = v.cat_slug
ON CONFLICT (slug) DO NOTHING;

-- 4) Secondary exams table
CREATE TABLE IF NOT EXISTS public.user_exam_secondary (
  user_id  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id  uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, exam_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_exam_secondary TO authenticated;
GRANT ALL ON public.user_exam_secondary TO service_role;
ALTER TABLE public.user_exam_secondary ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own secondary exams"
  ON public.user_exam_secondary FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users add own secondary exams"
  ON public.user_exam_secondary FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove own secondary exams"
  ON public.user_exam_secondary FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 5) Append-only history table
CREATE TABLE IF NOT EXISTS public.user_exam_history (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id      uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('primary_set','secondary_added','removed')),
  previous_id  uuid REFERENCES public.exams(id) ON DELETE SET NULL,
  changed_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_exam_history_user_time_idx
  ON public.user_exam_history (user_id, changed_at DESC);
GRANT SELECT, INSERT ON public.user_exam_history TO authenticated;
GRANT ALL ON public.user_exam_history TO service_role;
ALTER TABLE public.user_exam_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own exam history"
  ON public.user_exam_history FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users append own exam history"
  ON public.user_exam_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
