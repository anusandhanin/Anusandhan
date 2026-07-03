ALTER TABLE public.ai_flashcard_reviews
  ADD COLUMN IF NOT EXISTS stability numeric NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS difficulty numeric NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS retention numeric NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS ai_flashcard_reviews_next_review_idx
  ON public.ai_flashcard_reviews (user_id, next_review_at);