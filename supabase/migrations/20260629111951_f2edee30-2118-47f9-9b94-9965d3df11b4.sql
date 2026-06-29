
CREATE TABLE public.ai_flashcard_folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT,
  icon TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_flashcard_folders TO authenticated;
GRANT ALL ON public.ai_flashcard_folders TO service_role;
ALTER TABLE public.ai_flashcard_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own folders" ON public.ai_flashcard_folders FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_aifcf_touch BEFORE UPDATE ON public.ai_flashcard_folders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.ai_flashcard_decks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES public.ai_flashcard_folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  source_type TEXT NOT NULL DEFAULT 'topic',
  source_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  subject TEXT,
  pinned BOOLEAN NOT NULL DEFAULT false,
  favorite BOOLEAN NOT NULL DEFAULT false,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_flashcard_decks TO authenticated;
GRANT ALL ON public.ai_flashcard_decks TO service_role;
ALTER TABLE public.ai_flashcard_decks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own decks" ON public.ai_flashcard_decks FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_aifcd_touch BEFORE UPDATE ON public.ai_flashcard_decks FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX idx_aifcd_user ON public.ai_flashcard_decks(user_id);

CREATE TABLE public.ai_flashcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deck_id UUID NOT NULL REFERENCES public.ai_flashcard_decks(id) ON DELETE CASCADE,
  card_type TEXT NOT NULL DEFAULT 'qa',
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  hint TEXT,
  image_url TEXT,
  formula TEXT,
  difficulty TEXT NOT NULL DEFAULT 'medium',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_flashcards TO authenticated;
GRANT ALL ON public.ai_flashcards TO service_role;
ALTER TABLE public.ai_flashcards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own cards" ON public.ai_flashcards FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_aifc_touch BEFORE UPDATE ON public.ai_flashcards FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX idx_aifc_deck ON public.ai_flashcards(deck_id);

CREATE TABLE public.ai_flashcard_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.ai_flashcards(id) ON DELETE CASCADE,
  deck_id UUID NOT NULL REFERENCES public.ai_flashcard_decks(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'new',
  level TEXT NOT NULL DEFAULT 'new',
  ease NUMERIC NOT NULL DEFAULT 2.5,
  interval_days INT NOT NULL DEFAULT 0,
  repetitions INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  time_spent_seconds INT NOT NULL DEFAULT 0,
  last_rating TEXT,
  next_review_at TIMESTAMPTZ,
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, card_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_flashcard_reviews TO authenticated;
GRANT ALL ON public.ai_flashcard_reviews TO service_role;
ALTER TABLE public.ai_flashcard_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own reviews" ON public.ai_flashcard_reviews FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_aifcr_touch BEFORE UPDATE ON public.ai_flashcard_reviews FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE INDEX idx_aifcr_user ON public.ai_flashcard_reviews(user_id);
CREATE INDEX idx_aifcr_deck ON public.ai_flashcard_reviews(deck_id);
