-- Extend profiles with onboarding state + structured learner profile.
-- learner_profile is the seed of the Learning Engine (Phase C).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS onboarding_skipped_at   timestamptz,
  ADD COLUMN IF NOT EXISTS onboarding_step         smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS learner_profile         jsonb    NOT NULL DEFAULT '{}'::jsonb;

-- Fast lookup for the onboarding gate.
CREATE INDEX IF NOT EXISTS profiles_onboarding_state_idx
  ON public.profiles (id)
  WHERE onboarding_completed_at IS NULL AND onboarding_skipped_at IS NULL;

-- profiles already has RLS + owner policies; nothing to add there.
-- learner_profile shape (documented, not enforced — we want it extensible):
--   {
--     "academic": {
--        "age": number, "country": string, "institution": string,
--        "level": "school"|"college"|"other",
--        "class_or_degree": string, "course": string, "board_or_university": string,
--        "exam": string, "target_year": number
--     },
--     "preferences": {
--        "language": string, "daily_study_hours": number,
--        "preferred_time": "early_morning"|"morning"|"afternoon"|"evening"|"night",
--        "learning_style": "visual"|"reading"|"practice"|"mixed",
--        "primary_goal": "exam_prep"|"college"|"skill"|"revision"|"curiosity"
--     },
--     "meta": { "version": 1, "updated_at": iso-string }
--   }
