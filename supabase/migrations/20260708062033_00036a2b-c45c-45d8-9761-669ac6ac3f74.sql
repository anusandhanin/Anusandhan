-- ============================================================
-- Phase 1 — Database Performance: missing FK + composite indexes
-- All indexes are additive; safe to re-run.
-- ============================================================

-- ---------- study_notes ------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_study_notes_subject   ON public.study_notes (subject_id);
CREATE INDEX IF NOT EXISTS idx_study_notes_chapter   ON public.study_notes (chapter_id);

-- ---------- flashcards -------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_flashcards_subject    ON public.flashcards (subject_id);
CREATE INDEX IF NOT EXISTS idx_flashcards_chapter    ON public.flashcards (chapter_id);

-- ---------- quizzes ----------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_quizzes_subject       ON public.quizzes (subject_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_chapter       ON public.quizzes (chapter_id);

-- ---------- questions --------------------------------------------------
-- Hot path: submit_quiz_attempt, on_quiz_attempt_capture_mistakes trigger,
-- get_quiz_questions RPC — all filter by quiz_id.
CREATE INDEX IF NOT EXISTS idx_questions_quiz_order  ON public.questions (quiz_id, sort_order);

-- ---------- quiz_attempts ---------------------------------------------
-- (user_id, created_at DESC) serves weekly report, learning timeline,
-- performance snapshot, and generic "recent attempts" reads.
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_time ON public.quiz_attempts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz      ON public.quiz_attempts (quiz_id);

-- ---------- xp_events --------------------------------------------------
-- Written on every award_xp; read by weekly_leaderboard and user XP timelines.
CREATE INDEX IF NOT EXISTS idx_xp_events_user_time    ON public.xp_events (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_xp_events_created      ON public.xp_events (created_at DESC);

-- ---------- certificates ----------------------------------------------
CREATE INDEX IF NOT EXISTS idx_certificates_user      ON public.certificates (user_id);
CREATE INDEX IF NOT EXISTS idx_certificates_category  ON public.certificates (category_id);

-- ---------- AI tutor ---------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_ai_tutor_sessions_user     ON public.ai_tutor_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_tutor_sessions_subject  ON public.ai_tutor_sessions (subject_id);
CREATE INDEX IF NOT EXISTS idx_ai_tutor_messages_session  ON public.ai_tutor_messages (session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_tutor_messages_user     ON public.ai_tutor_messages (user_id, created_at DESC);

-- ---------- AI quiz generations ---------------------------------------
CREATE INDEX IF NOT EXISTS idx_ai_quiz_gen_user      ON public.ai_quiz_generations (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_quiz_gen_quiz      ON public.ai_quiz_generations (generated_quiz_id);

-- ---------- study plans ------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_study_plans_user      ON public.study_plans (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_plan_items_plan ON public.study_plan_items (plan_id);
CREATE INDEX IF NOT EXISTS idx_study_plan_items_user ON public.study_plan_items (user_id);

-- ---------- Nova -------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_nova_sessions_user    ON public.nova_sessions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nova_recs_subject     ON public.nova_recommendations (subject_id);
CREATE INDEX IF NOT EXISTS idx_nova_recs_chapter     ON public.nova_recommendations (chapter_id);

-- ---------- Ingestion worker (lease expiry sweep) ---------------------
-- lease_ingestion_jobs() picks up rows WHERE status='leased' AND
-- leased_at < now() - lease_seconds. Serve that scan with a partial index.
CREATE INDEX IF NOT EXISTS jobs_leased_idx
  ON public.content_ingestion_jobs (leased_at)
  WHERE status = 'leased';

-- ---------- Refresh planner stats -------------------------------------
ANALYZE public.questions;
ANALYZE public.quiz_attempts;
ANALYZE public.xp_events;
ANALYZE public.ai_tutor_messages;
ANALYZE public.content_ingestion_jobs;