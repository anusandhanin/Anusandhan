
-- 1) Expand mastery status vocabulary (7 states)
ALTER TABLE public.user_concept_mastery DROP CONSTRAINT IF EXISTS user_concept_mastery_status_check;
ALTER TABLE public.user_concept_mastery ADD CONSTRAINT user_concept_mastery_status_check
  CHECK (status IN ('not_started','learning','practicing','improving','good','mastered','needs_revision','weak'));

-- 2) Recent-performance fields
ALTER TABLE public.user_concept_mastery
  ADD COLUMN IF NOT EXISTS recent_accuracy numeric,
  ADD COLUMN IF NOT EXISTS recent_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS avg_time_seconds numeric,
  ADD COLUMN IF NOT EXISTS confidence numeric NOT NULL DEFAULT 0;

-- 3) Extended derive_mastery_status (new 4-arg overload; keeps existing 2-arg intact)
CREATE OR REPLACE FUNCTION public.derive_mastery_status(
  _mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer
) RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN COALESCE(_attempts,0) = 0 THEN 'not_started'
    WHEN _days_since IS NOT NULL AND _days_since > 21 AND COALESCE(_mastery,0) >= 0.6 THEN 'needs_revision'
    WHEN COALESCE(_mastery,0) >= 0.90 THEN 'mastered'
    WHEN COALESCE(_mastery,0) >= 0.75 THEN 'good'
    WHEN COALESCE(_mastery,0) >= 0.60 AND COALESCE(_recent_accuracy, _mastery) > COALESCE(_mastery,0) THEN 'improving'
    WHEN COALESCE(_mastery,0) >= 0.50 THEN 'practicing'
    WHEN COALESCE(_mastery,0) >= 0.30 THEN 'learning'
    ELSE 'weak'
  END;
$$;

-- 4) PYQ session -> topic mastery ingest
CREATE OR REPLACE FUNCTION public.ingest_pyq_session_mastery(_session_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid;
  _rows int := 0;
BEGIN
  SELECT user_id INTO _uid FROM public.pyq_practice_sessions WHERE id = _session_id;
  IF _uid IS NULL THEN RETURN 0; END IF;

  WITH sess AS (
    SELECT a.is_correct, a.is_skipped, a.time_taken_seconds,
           q.topic, q.chapter, q.subject
    FROM public.pyq_session_attempts a
    JOIN public.pyq_questions q ON q.id = a.question_id
    WHERE a.session_id = _session_id
  ),
  matched AS (
    SELECT c.id AS concept_id,
      COUNT(*) FILTER (WHERE NOT s.is_skipped)::int AS attempts,
      COUNT(*) FILTER (WHERE s.is_correct)::int AS correct,
      AVG(NULLIF(s.time_taken_seconds, 0)) AS avg_time
    FROM sess s
    JOIN public.concepts c ON
         (s.topic   IS NOT NULL AND LOWER(c.title)   = LOWER(s.topic))
      OR (s.chapter IS NOT NULL AND LOWER(c.chapter) = LOWER(s.chapter))
    GROUP BY c.id
    HAVING COUNT(*) FILTER (WHERE NOT s.is_skipped) > 0
  )
  INSERT INTO public.user_concept_mastery AS ucm
    (user_id, concept_id, mastery, status, attempts, correct,
     recent_accuracy, recent_attempts, avg_time_seconds,
     last_practiced_at, updated_at)
  SELECT
    _uid, m.concept_id,
    LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
    public.derive_mastery_status(
      LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
      m.attempts,
      LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
      0
    ),
    m.attempts, m.correct,
    LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
    m.attempts, m.avg_time,
    now(), now()
  FROM matched m
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    attempts         = ucm.attempts + EXCLUDED.attempts,
    correct          = ucm.correct + EXCLUDED.correct,
    mastery          = LEAST(1, GREATEST(0,
                         (ucm.correct + EXCLUDED.correct)::numeric
                         / NULLIF(ucm.attempts + EXCLUDED.attempts, 0))),
    recent_accuracy  = EXCLUDED.recent_accuracy,
    recent_attempts  = EXCLUDED.recent_attempts,
    avg_time_seconds = COALESCE(
      (COALESCE(ucm.avg_time_seconds, EXCLUDED.avg_time_seconds) + EXCLUDED.avg_time_seconds) / 2,
      EXCLUDED.avg_time_seconds
    ),
    status           = public.derive_mastery_status(
                         LEAST(1, GREATEST(0,
                           (ucm.correct + EXCLUDED.correct)::numeric
                           / NULLIF(ucm.attempts + EXCLUDED.attempts, 0))),
                         ucm.attempts + EXCLUDED.attempts,
                         EXCLUDED.recent_accuracy,
                         0
                       ),
    last_practiced_at = now(),
    updated_at        = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END; $$;

-- 5) Trigger: whenever a PYQ session becomes submitted, update intelligence
CREATE OR REPLACE FUNCTION public.tg_pyq_session_intelligence()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'submitted' AND (OLD.status IS DISTINCT FROM 'submitted') THEN
    PERFORM public.ingest_pyq_session_mastery(NEW.id);
    PERFORM public.update_streak(NEW.user_id);
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS pyq_session_intelligence_trg ON public.pyq_practice_sessions;
CREATE TRIGGER pyq_session_intelligence_trg
AFTER UPDATE ON public.pyq_practice_sessions
FOR EACH ROW EXECUTE FUNCTION public.tg_pyq_session_intelligence();

-- 6) Performance snapshot RPC
CREATE OR REPLACE FUNCTION public.get_performance_snapshot(_user_id uuid DEFAULT auth.uid())
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _res jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  WITH pyq AS (
    SELECT
      COALESCE(SUM(correct_count),0)::int AS c,
      COALESCE(SUM(wrong_count),0)::int   AS w,
      COALESCE(SUM(skipped_count),0)::int AS s,
      COALESCE(AVG(accuracy),0)::numeric  AS acc,
      COALESCE(AVG(avg_time_per_question),0)::numeric AS t,
      COALESCE(AVG(predicted_readiness),0)::numeric   AS readiness,
      COUNT(*)::int AS sessions
    FROM public.pyq_practice_sessions
    WHERE user_id = _uid AND status = 'submitted'
  ),
  quiz AS (
    SELECT
      COALESCE(SUM(correct_count),0)::int AS c,
      COALESCE(SUM(total_count),0)::int   AS t,
      COUNT(*)::int AS attempts
    FROM public.quiz_attempts WHERE user_id = _uid
  ),
  streak AS (
    SELECT current_streak, longest_streak
    FROM public.user_streaks WHERE user_id = _uid
  ),
  study_time AS (
    SELECT
      COALESCE(SUM(duration_seconds) FILTER (WHERE occurred_at::date = current_date),0)::int AS today,
      COALESCE(SUM(duration_seconds) FILTER (WHERE occurred_at >= now() - interval '7 days'),0)::int AS week,
      COALESCE(SUM(duration_seconds) FILTER (WHERE occurred_at >= now() - interval '30 days'),0)::int AS month
    FROM public.learning_events WHERE user_id = _uid
  ),
  mastery AS (
    SELECT
      COUNT(*) FILTER (WHERE status = 'mastered')::int AS mastered,
      COUNT(*) FILTER (WHERE status IN ('good','improving','practicing'))::int AS progressing,
      COUNT(*) FILTER (WHERE status IN ('weak','learning','needs_revision'))::int AS weak,
      COALESCE(AVG(mastery)*100, 0)::numeric AS avg_score,
      COUNT(*) FILTER (WHERE attempts > 0)::int AS active
    FROM public.user_concept_mastery WHERE user_id = _uid
  ),
  subj AS (
    SELECT COALESCE(jsonb_object_agg(subject, jsonb_build_object(
      'mastery', ROUND(m::numeric, 3),
      'concepts', n
    )), '{}'::jsonb) AS by_subject
    FROM (
      SELECT c.subject,
        AVG(COALESCE(ucm.mastery,0))::numeric AS m,
        COUNT(*)::int AS n
      FROM public.concepts c
      LEFT JOIN public.user_concept_mastery ucm
        ON ucm.concept_id = c.id AND ucm.user_id = _uid
      WHERE c.subject IS NOT NULL
      GROUP BY c.subject
    ) s
  )
  SELECT jsonb_build_object(
    'overall_accuracy', ROUND(GREATEST(
      pyq.acc,
      CASE WHEN quiz.t > 0 THEN quiz.c::numeric / quiz.t ELSE 0 END
    )::numeric, 3),
    'pyq', jsonb_build_object(
      'sessions', pyq.sessions,
      'correct', pyq.c, 'wrong', pyq.w, 'skipped', pyq.s,
      'accuracy', ROUND(pyq.acc, 3),
      'avg_time_per_question', ROUND(pyq.t, 1)
    ),
    'quiz', jsonb_build_object(
      'attempts', quiz.attempts, 'correct', quiz.c, 'total', quiz.t,
      'accuracy', CASE WHEN quiz.t > 0 THEN ROUND(quiz.c::numeric / quiz.t, 3) ELSE 0 END
    ),
    'exam_readiness', ROUND(pyq.readiness * 100, 1),
    'streak', jsonb_build_object(
      'current', COALESCE(streak.current_streak, 0),
      'longest', COALESCE(streak.longest_streak, 0)
    ),
    'study_time', jsonb_build_object(
      'today_minutes', ROUND(study_time.today / 60.0, 1),
      'week_minutes',  ROUND(study_time.week  / 60.0, 1),
      'month_minutes', ROUND(study_time.month / 60.0, 1)
    ),
    'mastery', jsonb_build_object(
      'mastered', mastery.mastered,
      'progressing', mastery.progressing,
      'weak', mastery.weak,
      'active_concepts', mastery.active,
      'avg_score', ROUND(mastery.avg_score, 1)
    ),
    'subjects', subj.by_subject
  ) INTO _res
  FROM pyq, quiz, streak, study_time, mastery, subj;

  RETURN COALESCE(_res, '{}'::jsonb);
END; $$;

-- 7) Weak & strong topics
CREATE OR REPLACE FUNCTION public.get_weak_topics(_user_id uuid DEFAULT auth.uid(), _limit integer DEFAULT 5)
RETURNS TABLE(
  concept_id uuid, slug text, title text, subject text, chapter text,
  mastery numeric, status text, attempts integer, last_practiced_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.slug, c.title, c.subject, c.chapter,
         m.mastery, m.status, m.attempts, m.last_practiced_at
  FROM public.user_concept_mastery m
  JOIN public.concepts c ON c.id = m.concept_id
  WHERE m.user_id = COALESCE(_user_id, auth.uid())
    AND m.attempts > 0
    AND (m.status IN ('weak','learning','needs_revision') OR COALESCE(m.mastery,0) < 0.6)
  ORDER BY m.mastery ASC NULLS FIRST, m.last_practiced_at ASC NULLS FIRST
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 5), 20));
$$;

CREATE OR REPLACE FUNCTION public.get_strong_topics(_user_id uuid DEFAULT auth.uid(), _limit integer DEFAULT 5)
RETURNS TABLE(
  concept_id uuid, slug text, title text, subject text, chapter text,
  mastery numeric, status text, attempts integer
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.slug, c.title, c.subject, c.chapter,
         m.mastery, m.status, m.attempts
  FROM public.user_concept_mastery m
  JOIN public.concepts c ON c.id = m.concept_id
  WHERE m.user_id = COALESCE(_user_id, auth.uid())
    AND m.attempts >= 3
    AND COALESCE(m.mastery,0) >= 0.75
  ORDER BY m.mastery DESC, m.attempts DESC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 5), 20));
$$;
