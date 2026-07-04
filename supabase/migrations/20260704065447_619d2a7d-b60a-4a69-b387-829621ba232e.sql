
CREATE TABLE public.raman_analytics_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conversation_id TEXT,
  surface TEXT,
  event_type TEXT NOT NULL,
  subject TEXT,
  chapter TEXT,
  concept TEXT,
  exam TEXT,
  quality_score NUMERIC(5,2),
  self_review JSONB NOT NULL DEFAULT '{}'::jsonb,
  signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  related_event_id UUID REFERENCES public.raman_analytics_events(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX raman_analytics_events_user_created_idx
  ON public.raman_analytics_events (user_id, created_at DESC);
CREATE INDEX raman_analytics_events_conversation_idx
  ON public.raman_analytics_events (conversation_id)
  WHERE conversation_id IS NOT NULL;
CREATE INDEX raman_analytics_events_type_idx
  ON public.raman_analytics_events (event_type);

GRANT SELECT, INSERT ON public.raman_analytics_events TO authenticated;
GRANT ALL ON public.raman_analytics_events TO service_role;

ALTER TABLE public.raman_analytics_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read their own raman analytics"
  ON public.raman_analytics_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert their own raman analytics"
  ON public.raman_analytics_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
