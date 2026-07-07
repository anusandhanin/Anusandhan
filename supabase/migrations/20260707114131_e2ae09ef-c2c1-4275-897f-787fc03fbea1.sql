
-- 1. Ensure admin role exists on the app_role enum
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'app_role' AND e.enumlabel = 'admin'
  ) THEN
    ALTER TYPE public.app_role ADD VALUE 'admin';
  END IF;
END$$;

-- 2. Storage policy for the private content-sources bucket (admins only)
CREATE POLICY "Admins manage content-sources storage"
ON storage.objects FOR ALL
TO authenticated
USING (bucket_id = 'content-sources' AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (bucket_id = 'content-sources' AND public.has_role(auth.uid(), 'admin'));

-- 3. content_sources catalog
CREATE TABLE public.content_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  authority text,
  category text,
  homepage_url text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.content_sources TO authenticated;
GRANT ALL ON public.content_sources TO service_role;
ALTER TABLE public.content_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read source catalog"
  ON public.content_sources FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage source catalog"
  ON public.content_sources FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER content_sources_touch BEFORE UPDATE ON public.content_sources
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 4. content_documents
CREATE TABLE public.content_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES public.content_sources(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  exam text,
  subject text,
  chapter text,
  language text NOT NULL DEFAULT 'en',
  year int,
  document_type text NOT NULL DEFAULT 'syllabus',
  storage_path text NOT NULL,
  mime_type text,
  size_bytes bigint,
  checksum text,
  version int NOT NULL DEFAULT 1,
  parent_document_id uuid REFERENCES public.content_documents(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'queued',
  processing_stage text,
  last_error text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  quality_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  page_count int,
  ocr_used boolean NOT NULL DEFAULT false,
  extracted_text_length int,
  processed_at timestamptz,
  published_at timestamptz,
  archived_at timestamptz,
  uploaded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_documents_status_chk
    CHECK (status IN ('queued','parsing','extracting','embedding','ready','failed','archived'))
);
CREATE INDEX content_documents_status_idx    ON public.content_documents(status);
CREATE INDEX content_documents_exam_idx      ON public.content_documents(exam);
CREATE INDEX content_documents_subject_idx   ON public.content_documents(subject);
CREATE INDEX content_documents_uploaded_idx  ON public.content_documents(uploaded_by);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_documents TO authenticated;
GRANT ALL ON public.content_documents TO service_role;
ALTER TABLE public.content_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage documents"
  ON public.content_documents FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER content_documents_touch BEFORE UPDATE ON public.content_documents
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 5. content_ingestion_jobs
CREATE TABLE public.content_ingestion_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.content_documents(id) ON DELETE CASCADE,
  stage text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  priority int NOT NULL DEFAULT 100,
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 3,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  result jsonb,
  last_error text,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  leased_at timestamptz,
  lease_token uuid,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT jobs_stage_chk  CHECK (stage IN ('parse','extract','embed','enrich','index')),
  CONSTRAINT jobs_status_chk CHECK (status IN ('queued','leased','running','succeeded','failed','cancelled'))
);
CREATE INDEX jobs_ready_idx    ON public.content_ingestion_jobs(status, priority, scheduled_at)
  WHERE status = 'queued';
CREATE INDEX jobs_document_idx ON public.content_ingestion_jobs(document_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_ingestion_jobs TO authenticated;
GRANT ALL ON public.content_ingestion_jobs TO service_role;
ALTER TABLE public.content_ingestion_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage jobs"
  ON public.content_ingestion_jobs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER content_jobs_touch BEFORE UPDATE ON public.content_ingestion_jobs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 6. content_extracted_items (+ vector embeddings)
CREATE TABLE public.content_extracted_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.content_documents(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.content_extracted_items(id) ON DELETE CASCADE,
  kind text NOT NULL,
  ordinal int NOT NULL DEFAULT 0,
  title text,
  body text,
  page_start int,
  page_end int,
  language text NOT NULL DEFAULT 'en',
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  tags text[] NOT NULL DEFAULT '{}',
  confidence numeric,
  bloom_level text,
  difficulty text,
  importance_score numeric,
  embedding vector(1536),
  approved boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT extracted_kind_chk CHECK (kind IN (
    'chapter','topic','subtopic','concept','question','answer','explanation',
    'definition','formula','example','case_study','diagram','fact','learning_objective'
  ))
);
CREATE INDEX extracted_document_idx  ON public.content_extracted_items(document_id, ordinal);
CREATE INDEX extracted_parent_idx    ON public.content_extracted_items(parent_id);
CREATE INDEX extracted_kind_idx      ON public.content_extracted_items(kind);
CREATE INDEX extracted_embedding_idx ON public.content_extracted_items
  USING hnsw (embedding vector_cosine_ops);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_extracted_items TO authenticated;
GRANT ALL ON public.content_extracted_items TO service_role;
ALTER TABLE public.content_extracted_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage extracted items"
  ON public.content_extracted_items FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER content_extracted_touch BEFORE UPDATE ON public.content_extracted_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 7. Enqueue helper
CREATE OR REPLACE FUNCTION public.enqueue_ingestion_job(
  _document_id uuid, _stage text, _priority int DEFAULT 100, _payload jsonb DEFAULT '{}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
  INSERT INTO public.content_ingestion_jobs (document_id, stage, priority, payload)
  VALUES (_document_id, _stage, _priority, COALESCE(_payload, '{}'::jsonb))
  RETURNING id INTO _id;
  RETURN _id;
END $$;
GRANT EXECUTE ON FUNCTION public.enqueue_ingestion_job(uuid, text, int, jsonb) TO authenticated, service_role;

-- 8. Atomic FIFO leaser for the worker
CREATE OR REPLACE FUNCTION public.lease_ingestion_jobs(_limit int DEFAULT 3, _lease_seconds int DEFAULT 300)
RETURNS SETOF public.content_ingestion_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _token uuid := gen_random_uuid();
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT id FROM public.content_ingestion_jobs
     WHERE (status = 'queued' AND scheduled_at <= now())
        OR (status = 'leased' AND leased_at < now() - make_interval(secs => _lease_seconds))
     ORDER BY priority ASC, scheduled_at ASC
     LIMIT GREATEST(1, LEAST(_limit, 20))
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.content_ingestion_jobs j
     SET status = 'leased',
         leased_at = now(),
         lease_token = _token,
         attempts = j.attempts + 1,
         updated_at = now()
    FROM picked
   WHERE j.id = picked.id
  RETURNING j.*;
END $$;
GRANT EXECUTE ON FUNCTION public.lease_ingestion_jobs(int, int) TO service_role;

-- 9. Seed the source catalog
INSERT INTO public.content_sources (slug, name, authority, category) VALUES
  ('ncert',      'NCERT',                'NCERT',                     'school'),
  ('cbse',       'CBSE',                 'CBSE',                      'board'),
  ('icse',       'ICSE / CISCE',         'CISCE',                     'board'),
  ('nios',       'NIOS',                 'NIOS',                      'board'),
  ('state-boards','State Boards',        'State Governments',         'board'),
  ('upsc',       'UPSC',                 'Union Public Service Commission','competitive'),
  ('ssc',        'SSC',                  'Staff Selection Commission','competitive'),
  ('banking',    'Banking (IBPS/SBI/RBI)','IBPS/SBI/RBI',             'competitive'),
  ('railways',   'Railways (RRB)',       'Railway Recruitment Boards','competitive'),
  ('defence',    'Defence (NDA/CDS/AFCAT)','UPSC / Ministry of Defence','competitive'),
  ('jee',        'JEE (Main & Advanced)','NTA / JAB',                 'engineering'),
  ('neet',       'NEET',                 'NTA',                       'medical'),
  ('gate',       'GATE',                 'IISc / IITs',               'pg-engineering'),
  ('cat',        'CAT',                  'IIMs',                      'management'),
  ('cuet',       'CUET',                 'NTA',                       'university'),
  ('ugc-net',    'UGC NET',              'NTA / UGC',                 'research'),
  ('state-psc',  'State PSCs',           'State Public Service Commissions','competitive'),
  ('rajasthan',  'Rajasthan Exams (RPSC/RSMSSB)','RPSC / RSMSSB',     'competitive'),
  ('ignou',      'IGNOU',                'IGNOU',                     'university'),
  ('iit',        'IITs',                 'Indian Institutes of Technology','university'),
  ('nit',        'NITs',                 'National Institutes of Technology','university')
ON CONFLICT (slug) DO NOTHING;

-- 10. Schedule the worker (every minute)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'content-ingestion-worker') THEN
    PERFORM cron.unschedule('content-ingestion-worker');
  END IF;
END$$;

SELECT cron.schedule(
  'content-ingestion-worker',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://project--dxwptzmxzkvpwiqafqso.lovable.app/api/public/hooks/process-ingestion-jobs',
    headers := jsonb_build_object(
      'Content-Type','application/json',
      'apikey','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR4d3B0em14emt2cHdpcWFmcXNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0NzAxMjgsImV4cCI6MjA5ODA0NjEyOH0.xDUjILSHoMo_yxJvBCrfafQ0jGG-_IwmhMdoML56vF8'
    ),
    body := jsonb_build_object('trigger','cron','ts', now())
  );
  $$
);
