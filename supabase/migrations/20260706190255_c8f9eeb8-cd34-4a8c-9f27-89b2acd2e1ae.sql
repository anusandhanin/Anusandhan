
-- Priority score cache ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.raman_priority_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_id uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  score numeric NOT NULL DEFAULT 0,        -- 0..100, higher = higher priority
  factors jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence numeric NOT NULL DEFAULT 0.5, -- 0..1, how sure Raman is
  computed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, concept_id)
);

CREATE INDEX IF NOT EXISTS raman_priority_scores_user_score_idx
  ON public.raman_priority_scores (user_id, score DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.raman_priority_scores TO authenticated;
GRANT ALL ON public.raman_priority_scores TO service_role;

ALTER TABLE public.raman_priority_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "raman_priority_scores_select_own"
  ON public.raman_priority_scores FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "raman_priority_scores_modify_own"
  ON public.raman_priority_scores FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Compute --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compute_raman_priority_scores(_user_id uuid DEFAULT auth.uid())
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _exam text;
  _rows int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT COALESCE(learner_profile->>'exam', learner_profile->>'target_exam', '')
    INTO _exam FROM public.profiles WHERE id = _uid;

  WITH mistakes_agg AS (
    SELECT concept_id, COUNT(*) AS n
      FROM public.mistakes
     WHERE user_id = _uid AND resolved_at IS NULL AND concept_id IS NOT NULL
     GROUP BY concept_id
  ),
  base AS (
    SELECT
      c.id AS concept_id,
      COALESCE(m.mastery, 0)::numeric AS mastery,
      COALESCE(m.attempts, 0)::int AS attempts,
      COALESCE(m.correct, 0)::int AS correct,
      m.last_practiced_at,
      c.difficulty, c.importance, c.exam_weight,
      COALESCE(mk.n, 0) AS mistake_count,
      COALESCE(w.weight, c.exam_weight) AS effective_weight
    FROM public.concepts c
    LEFT JOIN public.user_concept_mastery m
      ON m.concept_id = c.id AND m.user_id = _uid
    LEFT JOIN mistakes_agg mk ON mk.concept_id = c.id
    LEFT JOIN public.concept_exam_weights w
      ON w.concept_id = c.id AND _exam <> '' AND w.exam_slug = _exam
    WHERE COALESCE(m.attempts, 0) > 0 OR COALESCE(mk.n, 0) > 0
  ),
  scored AS (
    SELECT
      b.concept_id,
      -- Individual factors (each 0..1)
      GREATEST(0, LEAST(1, 1 - b.mastery))                                              AS mastery_gap,
      LEAST(1,
        EXTRACT(EPOCH FROM (now() - COALESCE(b.last_practiced_at, now() - interval '30 days')))
        / EXTRACT(EPOCH FROM interval '14 days')
      )                                                                                 AS decay,
      LEAST(1, b.mistake_count::numeric / 5.0)                                          AS mistake_load,
      (b.effective_weight::numeric / 5.0)                                               AS exam_weight_n,
      CASE WHEN b.attempts > 0 THEN GREATEST(0, 1 - b.correct::numeric / b.attempts) ELSE 0 END AS accuracy_gap,
      (b.importance::numeric / 5.0)                                                     AS importance_n,
      (b.difficulty::numeric / 5.0)                                                     AS difficulty_n,
      CASE WHEN b.attempts >= 3 THEN 0.9 WHEN b.attempts >= 1 THEN 0.6 ELSE 0.3 END     AS confidence,
      b.mastery, b.attempts, b.mistake_count, b.last_practiced_at, b.effective_weight
    FROM base b
  ),
  final AS (
    SELECT
      s.concept_id,
      ROUND(100 * (
        0.30 * s.mastery_gap +
        0.20 * s.decay +
        0.15 * s.mistake_load +
        0.15 * s.exam_weight_n +
        0.10 * s.accuracy_gap +
        0.05 * s.importance_n +
        0.05 * s.difficulty_n
      ))::numeric AS score,
      s.confidence,
      jsonb_build_object(
        'mastery',        s.mastery,
        'mastery_gap',    ROUND(s.mastery_gap::numeric, 3),
        'decay',          ROUND(s.decay::numeric, 3),
        'mistakes',       s.mistake_count,
        'mistake_load',   ROUND(s.mistake_load::numeric, 3),
        'exam_weight',    s.effective_weight,
        'accuracy_gap',   ROUND(s.accuracy_gap::numeric, 3),
        'attempts',       s.attempts,
        'last_practiced', s.last_practiced_at
      ) AS factors
    FROM scored s
  )
  INSERT INTO public.raman_priority_scores (user_id, concept_id, score, factors, confidence, computed_at)
  SELECT _uid, f.concept_id, f.score, f.factors, f.confidence, now()
    FROM final f
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    score = EXCLUDED.score,
    factors = EXCLUDED.factors,
    confidence = EXCLUDED.confidence,
    computed_at = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END; $function$;

-- Next Best Action -----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_raman_next_best_action(_user_id uuid DEFAULT auth.uid())
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _row RECORD;
  _action text;
  _to text;
  _label text;
  _why text;
  _days int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT s.*, c.title, c.subject, c.chapter, c.slug
    INTO _row
    FROM public.raman_priority_scores s
    JOIN public.concepts c ON c.id = s.concept_id
   WHERE s.user_id = _uid
   ORDER BY s.score DESC, s.confidence DESC
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'no_scores',
      'message', 'Complete a quiz or study session so Raman can plan your next step.'
    );
  END IF;

  _days := COALESCE(EXTRACT(DAY FROM now() - (_row.factors->>'last_practiced')::timestamptz), 30)::int;

  IF (_row.factors->>'mistakes')::int > 0 THEN
    _action := 'practice_mistakes';
    _to := '/mistake-book';
    _label := 'Practice mistakes in ' || COALESCE(_row.chapter, _row.title);
    _why := 'You have ' || (_row.factors->>'mistakes') || ' unresolved mistake' ||
            CASE WHEN (_row.factors->>'mistakes')::int = 1 THEN '' ELSE 's' END ||
            ' in this topic and your mastery is at ' ||
            ROUND(((_row.factors->>'mastery')::numeric) * 100)::text || '%.';
  ELSIF (_row.factors->>'mastery')::numeric < 0.5 THEN
    _action := 'study_notes';
    _to := '/study-hub/' || lower(replace(COALESCE(_row.chapter, _row.title), ' ', '%20'));
    _label := 'Study ' || COALESCE(_row.chapter, _row.title);
    _why := 'Mastery is only ' || ROUND(((_row.factors->>'mastery')::numeric) * 100)::text ||
            '% — building foundations here will unlock later topics.';
  ELSIF _days > 7 THEN
    _action := 'review_flashcards';
    _to := '/ai/smart-flashcards';
    _label := 'Review ' || COALESCE(_row.chapter, _row.title);
    _why := 'You haven''t revised this in ' || _days ||
            ' days — a short flashcard pass will stop it from decaying.';
  ELSIF (_row.factors->>'mastery')::numeric < 0.85 THEN
    _action := 'retry_quiz';
    _to := '/ai/quiz-studio';
    _label := 'Take a quiz on ' || COALESCE(_row.chapter, _row.title);
    _why := 'You''re close — a quiz at your current mastery of ' ||
            ROUND(((_row.factors->>'mastery')::numeric) * 100)::text || '% should push you toward mastered.';
  ELSE
    _action := 'advance';
    _to := '/study-hub';
    _label := 'Explore a new topic';
    _why := 'You''ve mastered your top-priority concept — time to advance.';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'action', _action,
    'to', _to,
    'label', _label,
    'why', _why,
    'concept', jsonb_build_object(
      'id', _row.concept_id,
      'title', _row.title,
      'subject', _row.subject,
      'chapter', _row.chapter,
      'slug', _row.slug
    ),
    'score', _row.score,
    'confidence', _row.confidence,
    'factors', _row.factors
  );
END; $function$;
