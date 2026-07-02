
ALTER TABLE public.ai_notes
  ADD COLUMN IF NOT EXISTS favorited boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS subject text,
  ADD COLUMN IF NOT EXISTS reading_time_minutes integer,
  ADD COLUMN IF NOT EXISTS ai_model text,
  ADD COLUMN IF NOT EXISTS last_opened_at timestamptz;

CREATE INDEX IF NOT EXISTS ai_notes_user_last_opened_idx ON public.ai_notes (user_id, last_opened_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS ai_notes_user_favorited_idx ON public.ai_notes (user_id, favorited);
CREATE INDEX IF NOT EXISTS ai_notes_tags_gin_idx ON public.ai_notes USING gin (tags);
