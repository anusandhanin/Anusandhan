
CREATE TABLE public.ai_note_folders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_note_folders TO authenticated;
GRANT ALL ON public.ai_note_folders TO service_role;
ALTER TABLE public.ai_note_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own folders" ON public.ai_note_folders FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.ai_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES public.ai_note_folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Untitled Notes',
  topic TEXT,
  format TEXT NOT NULL DEFAULT 'short',
  content TEXT NOT NULL DEFAULT '',
  source_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_notes TO authenticated;
GRANT ALL ON public.ai_notes TO service_role;
ALTER TABLE public.ai_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notes" ON public.ai_notes FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX ai_notes_user_updated_idx ON public.ai_notes (user_id, updated_at DESC);
CREATE INDEX ai_notes_folder_idx ON public.ai_notes (folder_id);

CREATE OR REPLACE FUNCTION public.tg_ai_notes_touch() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER ai_notes_touch BEFORE UPDATE ON public.ai_notes
  FOR EACH ROW EXECUTE FUNCTION public.tg_ai_notes_touch();
CREATE TRIGGER ai_note_folders_touch BEFORE UPDATE ON public.ai_note_folders
  FOR EACH ROW EXECUTE FUNCTION public.tg_ai_notes_touch();
