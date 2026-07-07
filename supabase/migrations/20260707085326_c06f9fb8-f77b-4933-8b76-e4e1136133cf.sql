
CREATE TABLE IF NOT EXISTS public.exam_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES public.exams(id) ON DELETE CASCADE,
  category text NOT NULL,
  title text NOT NULL,
  summary text,
  body text,
  official_url text,
  important_dates jsonb NOT NULL DEFAULT '[]'::jsonb,
  vacancies_total integer,
  eligibility text,
  event_date timestamptz,
  status text NOT NULL DEFAULT 'draft',
  featured boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'admin',
  source_ref text,
  ai_summary text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exam_notifications_exam ON public.exam_notifications(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_notifications_status_published
  ON public.exam_notifications(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_notifications_event_date
  ON public.exam_notifications(event_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_notifications TO authenticated;
GRANT ALL ON public.exam_notifications TO service_role;

ALTER TABLE public.exam_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read published notifications"
  ON public.exam_notifications FOR SELECT
  TO authenticated
  USING (status = 'published');

CREATE POLICY "admins read all notifications"
  ON public.exam_notifications FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins insert notifications"
  ON public.exam_notifications FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins update notifications"
  ON public.exam_notifications FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins delete notifications"
  ON public.exam_notifications FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER exam_notifications_updated_at
  BEFORE UPDATE ON public.exam_notifications
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
