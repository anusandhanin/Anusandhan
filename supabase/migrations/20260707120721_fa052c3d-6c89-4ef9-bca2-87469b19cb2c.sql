
-- Slice 4: Content review workflow

-- 1. Review status column on documents (default pending_review)
ALTER TABLE public.content_documents
  ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('pending_review','approved','published','rejected','archived')),
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_notes TEXT;

CREATE INDEX IF NOT EXISTS content_documents_review_status_idx
  ON public.content_documents (review_status);

-- 2. Audit log
CREATE TABLE IF NOT EXISTS public.content_review_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.content_documents(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (action IN (
    'submit','approve','publish','reject','archive','reopen','edit'
  )),
  from_status TEXT,
  to_status TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.content_review_events TO authenticated;
GRANT ALL ON public.content_review_events TO service_role;

ALTER TABLE public.content_review_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view review events"
  ON public.content_review_events FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert review events"
  ON public.content_review_events FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND actor_id = auth.uid());

CREATE INDEX IF NOT EXISTS content_review_events_document_idx
  ON public.content_review_events (document_id, created_at DESC);
