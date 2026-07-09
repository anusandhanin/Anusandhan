
-- =========================================================
-- reader_highlights
-- =========================================================
CREATE TABLE public.reader_highlights (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.ai_notes(id) ON DELETE CASCADE,
  color TEXT NOT NULL DEFAULT 'yellow'
    CHECK (color IN ('yellow','green','blue','pink','purple')),
  quote TEXT NOT NULL,
  prefix TEXT,
  suffix TEXT,
  paragraph_index INTEGER,
  label TEXT,
  concept TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reader_highlights TO authenticated;
GRANT ALL ON public.reader_highlights TO service_role;
ALTER TABLE public.reader_highlights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reader_highlights" ON public.reader_highlights
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX reader_highlights_user_note_idx ON public.reader_highlights(user_id, note_id, created_at DESC);
CREATE TRIGGER reader_highlights_updated_at BEFORE UPDATE ON public.reader_highlights
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- reader_bookmarks
-- =========================================================
CREATE TABLE public.reader_bookmarks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.ai_notes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'paragraph'
    CHECK (kind IN ('page','paragraph','chapter')),
  anchor TEXT,
  paragraph_index INTEGER,
  name TEXT,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reader_bookmarks TO authenticated;
GRANT ALL ON public.reader_bookmarks TO service_role;
ALTER TABLE public.reader_bookmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reader_bookmarks" ON public.reader_bookmarks
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX reader_bookmarks_user_note_idx ON public.reader_bookmarks(user_id, note_id, pinned DESC, created_at DESC);
CREATE TRIGGER reader_bookmarks_updated_at BEFORE UPDATE ON public.reader_bookmarks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- reader_annotations
-- =========================================================
CREATE TABLE public.reader_annotations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.ai_notes(id) ON DELETE CASCADE,
  highlight_id UUID REFERENCES public.reader_highlights(id) ON DELETE CASCADE,
  paragraph_index INTEGER,
  body TEXT NOT NULL DEFAULT '',
  tags TEXT[] NOT NULL DEFAULT '{}',
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reader_annotations TO authenticated;
GRANT ALL ON public.reader_annotations TO service_role;
ALTER TABLE public.reader_annotations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reader_annotations" ON public.reader_annotations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX reader_annotations_user_note_idx ON public.reader_annotations(user_id, note_id, created_at DESC);
CREATE TRIGGER reader_annotations_updated_at BEFORE UPDATE ON public.reader_annotations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- reader_events (append-only activity log)
-- =========================================================
CREATE TABLE public.reader_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.ai_notes(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.reader_events TO authenticated;
GRANT ALL ON public.reader_events TO service_role;
ALTER TABLE public.reader_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reader_events select" ON public.reader_events
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own reader_events insert" ON public.reader_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE INDEX reader_events_user_created_idx ON public.reader_events(user_id, created_at DESC);
CREATE INDEX reader_events_note_created_idx ON public.reader_events(note_id, created_at DESC);
