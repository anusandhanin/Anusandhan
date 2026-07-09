
-- 1) Extend exam_notifications for ingestion tracking
ALTER TABLE public.exam_notifications
  ADD COLUMN IF NOT EXISTS content_hash text,
  ADD COLUMN IF NOT EXISTS source_provider text,
  ADD COLUMN IF NOT EXISTS source_url text,
  ADD COLUMN IF NOT EXISTS notification_type text,
  ADD COLUMN IF NOT EXISTS application_start timestamptz,
  ADD COLUMN IF NOT EXISTS application_end timestamptz,
  ADD COLUMN IF NOT EXISTS apply_url text,
  ADD COLUMN IF NOT EXISTS raw_payload jsonb,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS exam_notifications_content_hash_key
  ON public.exam_notifications (content_hash) WHERE content_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_exam_notifications_provider
  ON public.exam_notifications (source_provider);
CREATE INDEX IF NOT EXISTS idx_exam_notifications_app_window
  ON public.exam_notifications (application_start, application_end);

-- 2) Ingestion source config
CREATE TABLE IF NOT EXISTS public.notification_ingestion_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  display_name text NOT NULL,
  adapter text NOT NULL,
  base_url text,
  category text,
  enabled boolean NOT NULL DEFAULT true,
  schedule_cron text,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_run_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_ingestion_sources TO authenticated;
GRANT ALL ON public.notification_ingestion_sources TO service_role;
ALTER TABLE public.notification_ingestion_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins manage ingestion sources"
  ON public.notification_ingestion_sources FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER notification_ingestion_sources_updated_at
  BEFORE UPDATE ON public.notification_ingestion_sources
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3) Ingestion run log
CREATE TABLE IF NOT EXISTS public.notification_ingestion_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES public.notification_ingestion_sources(id) ON DELETE CASCADE,
  source_slug text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  items_seen integer NOT NULL DEFAULT 0,
  items_new integer NOT NULL DEFAULT 0,
  items_updated integer NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.notification_ingestion_runs TO authenticated;
GRANT ALL ON public.notification_ingestion_runs TO service_role;
ALTER TABLE public.notification_ingestion_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins read ingestion runs"
  ON public.notification_ingestion_runs FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_ingestion_runs_source_started
  ON public.notification_ingestion_runs (source_slug, started_at DESC);

-- 4) Seed reference sources
INSERT INTO public.notification_ingestion_sources (slug, display_name, adapter, base_url, category, schedule_cron, config)
VALUES
  ('upsc-whats-new', 'UPSC - What''s New', 'upsc', 'https://www.upsc.gov.in/whats-new', 'UPSC', '*/30 * * * *', '{}'::jsonb),
  ('ssc-notice-board', 'SSC - Notice Board', 'ssc-rss', 'https://ssc.gov.in/rss/notices', 'SSC', '*/30 * * * *', '{}'::jsonb),
  ('employment-news', 'Employment News - Latest Jobs', 'employment-news', 'https://www.employmentnews.gov.in/newemp/MainContentServlet?type=1', 'General', '0 * * * *', '{}'::jsonb)
ON CONFLICT (slug) DO NOTHING;
