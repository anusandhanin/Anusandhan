
-- Phase 11.1 — Learning Map intelligence layer

-- 1) Per-exam concept weight overlay
CREATE TABLE IF NOT EXISTS public.concept_exam_weights (
  concept_id uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  exam_slug  text NOT NULL,
  weight     int  NOT NULL DEFAULT 3 CHECK (weight BETWEEN 1 AND 5),
  frequency  int  NOT NULL DEFAULT 1 CHECK (frequency BETWEEN 1 AND 5),
  notes      text,
  PRIMARY KEY (concept_id, exam_slug)
);
GRANT SELECT ON public.concept_exam_weights TO authenticated;
GRANT ALL    ON public.concept_exam_weights TO service_role;
ALTER TABLE public.concept_exam_weights ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "concept_exam_weights readable to authenticated" ON public.concept_exam_weights;
CREATE POLICY "concept_exam_weights readable to authenticated"
  ON public.concept_exam_weights FOR SELECT TO authenticated USING (true);

-- Seed a couple of exam profiles from base exam_weight so overlay is non-empty
INSERT INTO public.concept_exam_weights (concept_id, exam_slug, weight, frequency)
SELECT id, 'jee_main',  exam_weight, LEAST(5, GREATEST(1, importance)) FROM public.concepts
ON CONFLICT DO NOTHING;
INSERT INTO public.concept_exam_weights (concept_id, exam_slug, weight, frequency)
SELECT id, 'neet',
  CASE WHEN subject IN ('Physics','Chemistry') THEN exam_weight
       WHEN subject = 'Biology' THEN 5 ELSE GREATEST(1, exam_weight - 1) END,
  LEAST(5, GREATEST(1, importance))
FROM public.concepts
ON CONFLICT DO NOTHING;
INSERT INTO public.concept_exam_weights (concept_id, exam_slug, weight, frequency)
SELECT id, 'boards', GREATEST(2, exam_weight - 1), 3 FROM public.concepts
ON CONFLICT DO NOTHING;

-- 2) Enhanced mastery recompute using more signals
CREATE OR REPLACE FUNCTION public.recompute_user_mastery(_user_id uuid DEFAULT auth.uid())
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := COALESCE(_user_id, auth.uid()); _rows int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  WITH quiz_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(qa.correct_count)::numeric AS correct,
      SUM(GREATEST(qa.total_count,1))::numeric AS total,
      MAX(qa.created_at) AS last_at
    FROM public.concepts c
    JOIN public.quiz_attempts qa ON qa.user_id = _uid
    JOIN public.quizzes q ON q.id = qa.quiz_id
    WHERE LOWER(COALESCE(q.title,''))       LIKE '%' || LOWER(c.title) || '%'
       OR LOWER(COALESCE(q.description,'')) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  flash_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(CASE WHEN r.last_rating IN ('good','easy') OR r.correct_count > r.incorrect_count THEN 1 ELSE 0 END)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(r.updated_at) AS last_at
    FROM public.concepts c
    JOIN public.ai_flashcards f ON f.user_id = _uid
      AND (LOWER(f.front) LIKE '%' || LOWER(c.title) || '%'
           OR LOWER(COALESCE(f.back,'')) LIKE '%' || LOWER(c.title) || '%')
    JOIN public.ai_flashcard_reviews r ON r.card_id = f.id AND r.user_id = _uid
    GROUP BY c.id
  ),
  event_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(COALESCE(e.accuracy, e.completion_percentage/100.0, 0.5))::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(e.occurred_at) AS last_at
    FROM public.concepts c
    JOIN public.learning_events e ON e.user_id = _uid
      AND (LOWER(COALESCE(e.topic,''))    LIKE '%' || LOWER(c.title) || '%'
        OR LOWER(COALESCE(e.subtopic,'')) LIKE '%' || LOWER(c.title) || '%')
    GROUP BY c.id
  ),
  notes_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      (COUNT(*) * 0.65)::numeric AS correct,  -- engagement, mild positive
      COUNT(*)::numeric AS total,
      MAX(n.updated_at) AS last_at
    FROM public.concepts c
    JOIN public.ai_notes n ON n.user_id = _uid
      AND (LOWER(n.title) LIKE '%' || LOWER(c.title) || '%'
        OR LOWER(COALESCE(n.topic,'')) LIKE '%' || LOWER(c.title) || '%')
    GROUP BY c.id
  ),
  plan_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(CASE WHEN i.completed THEN 1 ELSE 0 END)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(i.created_at) AS last_at
    FROM public.concepts c
    JOIN public.study_plan_items i ON i.user_id = _uid
      AND LOWER(i.title) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  nova_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      (COUNT(*) * 0.55)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(m.created_at) AS last_at
    FROM public.concepts c
    JOIN public.nova_messages m ON m.user_id = _uid
      AND LOWER(m.content) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  merged AS (
    SELECT concept_id,
      SUM(attempts)::int AS attempts,
      SUM(correct)       AS correct,
      SUM(total)         AS total,
      MAX(last_at)       AS last_at
    FROM (
      SELECT * FROM quiz_signal
      UNION ALL SELECT * FROM flash_signal
      UNION ALL SELECT * FROM event_signal
      UNION ALL SELECT * FROM notes_signal
      UNION ALL SELECT * FROM plan_signal
      UNION ALL SELECT * FROM nova_signal
    ) s
    GROUP BY concept_id
  )
  INSERT INTO public.user_concept_mastery (user_id, concept_id, mastery, status, attempts, correct, last_practiced_at, updated_at)
  SELECT
    _uid, m.concept_id,
    LEAST(1, GREATEST(0, m.correct / NULLIF(m.total, 0))),
    public.derive_mastery_status(LEAST(1, GREATEST(0, m.correct / NULLIF(m.total, 0))), m.attempts),
    m.attempts,
    LEAST(m.attempts, GREATEST(0, m.correct::int)),
    m.last_at, now()
  FROM merged m
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    mastery = EXCLUDED.mastery, status = EXCLUDED.status,
    attempts = EXCLUDED.attempts, correct = EXCLUDED.correct,
    last_practiced_at = EXCLUDED.last_practiced_at, updated_at = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END; $$;

-- 3) Rich per-concept explanation (evidence + prediction + timeline + weak prereqs)
CREATE OR REPLACE FUNCTION public.get_concept_explanation(_slug text, _user_id uuid DEFAULT auth.uid())
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _concept RECORD;
  _mastery RECORD;
  _evidence jsonb := '[]'::jsonb;
  _weak jsonb := '[]'::jsonb;
  _timeline jsonb := '[]'::jsonb;
  _downstream int := 0;
  _sessions_estimate int := 0;
  _wrong_quiz int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _concept FROM public.concepts WHERE slug = _slug;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','not_found'); END IF;

  SELECT * INTO _mastery FROM public.user_concept_mastery WHERE user_id = _uid AND concept_id = _concept.id;

  -- Downstream count (transitive dependents via prerequisite edges)
  WITH RECURSIVE down AS (
    SELECT to_concept AS id FROM public.concept_edges WHERE from_concept = _concept.id AND relation = 'prerequisite'
    UNION
    SELECT e.to_concept FROM public.concept_edges e JOIN down d ON e.from_concept = d.id AND e.relation = 'prerequisite'
  )
  SELECT COUNT(*)::int INTO _downstream FROM down;

  -- Wrong quiz question estimate
  SELECT COALESCE(SUM(GREATEST(0, qa.total_count - qa.correct_count)), 0)::int
    INTO _wrong_quiz
  FROM public.quiz_attempts qa JOIN public.quizzes q ON q.id = qa.quiz_id
  WHERE qa.user_id = _uid
    AND (LOWER(COALESCE(q.title,'')) LIKE '%' || LOWER(_concept.title) || '%'
      OR LOWER(COALESCE(q.description,'')) LIKE '%' || LOWER(_concept.title) || '%');

  -- Weak prereqs
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'title', p.title,
    'mastery', COALESCE(m.mastery, 0),
    'status', COALESCE(m.status, 'not_started')
  ) ORDER BY COALESCE(m.mastery, 0) ASC), '[]'::jsonb)
  INTO _weak
  FROM public.concept_edges e
  JOIN public.concepts p ON p.id = e.from_concept
  LEFT JOIN public.user_concept_mastery m ON m.concept_id = p.id AND m.user_id = _uid
  WHERE e.to_concept = _concept.id AND e.relation = 'prerequisite'
    AND COALESCE(m.mastery, 0) < 0.6;

  -- Evidence bullets
  _evidence := jsonb_build_array();
  IF _mastery.mastery IS NOT NULL THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','mastery',
      'label','Your current mastery of ' || _concept.title || ' is ' || ROUND(_mastery.mastery * 100)::text || '%',
      'value', _mastery.mastery);
  ELSE
    _evidence := _evidence || jsonb_build_object(
      'kind','not_started',
      'label','You haven''t practiced ' || _concept.title || ' yet');
  END IF;
  IF _wrong_quiz > 0 THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','quiz_errors',
      'label','You missed ' || _wrong_quiz || ' related quiz question' || CASE WHEN _wrong_quiz=1 THEN '' ELSE 's' END,
      'value', _wrong_quiz);
  END IF;
  IF _downstream > 0 THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','unlocks',
      'label','Mastering this unlocks ' || _downstream || ' downstream concept' || CASE WHEN _downstream=1 THEN '' ELSE 's' END,
      'value', _downstream);
  END IF;
  IF jsonb_array_length(_weak) > 0 THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','prereq',
      'label',(_weak->0->>'title') || ' (a prerequisite) is at ' || ROUND(((_weak->0->>'mastery')::numeric) * 100)::text || '%',
      'value',(_weak->0->>'mastery')::numeric);
  END IF;

  -- Sessions estimate to mastery: gap / 0.07 per session, min 1
  _sessions_estimate := GREATEST(0, CEIL(GREATEST(0, 0.85 - COALESCE(_mastery.mastery, 0)) / 0.07))::int;

  -- Timeline (recent 15 events across signals)
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.at DESC), '[]'::jsonb)
  INTO _timeline
  FROM (
    SELECT qa.created_at AS at, 'quiz'::text AS kind,
      ('Quiz: ' || qa.correct_count || '/' || qa.total_count)::text AS detail
    FROM public.quiz_attempts qa JOIN public.quizzes q ON q.id = qa.quiz_id
    WHERE qa.user_id = _uid
      AND (LOWER(COALESCE(q.title,'')) LIKE '%' || LOWER(_concept.title) || '%')
    UNION ALL
    SELECT r.updated_at AS at, 'flashcard'::text,
      ('Flashcard review: ' || COALESCE(r.last_rating,'reviewed'))::text
    FROM public.ai_flashcard_reviews r
    JOIN public.ai_flashcards f ON f.id = r.card_id
    WHERE r.user_id = _uid
      AND (LOWER(f.front) LIKE '%' || LOWER(_concept.title) || '%')
    UNION ALL
    SELECT n.updated_at AS at, 'note'::text, ('Note: ' || n.title)::text
    FROM public.ai_notes n WHERE n.user_id = _uid
      AND (LOWER(n.title) LIKE '%' || LOWER(_concept.title) || '%')
    UNION ALL
    SELECT e.occurred_at AS at, 'session'::text,
      ('Study: ' || COALESCE(e.topic, e.event_type))::text
    FROM public.learning_events e WHERE e.user_id = _uid
      AND (LOWER(COALESCE(e.topic,'')) LIKE '%' || LOWER(_concept.title) || '%')
    ORDER BY at DESC LIMIT 15
  ) t;

  RETURN jsonb_build_object(
    'concept', jsonb_build_object('id',_concept.id,'slug',_concept.slug,'title',_concept.title,'subject',_concept.subject),
    'mastery', COALESCE(_mastery.mastery, 0),
    'status',  COALESCE(_mastery.status, 'not_started'),
    'attempts', COALESCE(_mastery.attempts, 0),
    'evidence', _evidence,
    'weak_prereqs', _weak,
    'timeline', _timeline,
    'prediction', jsonb_build_object(
      'downstream_count', _downstream,
      'sessions_to_master', _sessions_estimate,
      'wrong_quiz_questions', _wrong_quiz
    )
  );
END; $$;

-- 4) Root-cause blocker finder: prereqs shared by many weak concepts
CREATE OR REPLACE FUNCTION public.find_root_blockers(_user_id uuid DEFAULT auth.uid(), _limit int DEFAULT 5)
RETURNS TABLE(concept_id uuid, slug text, title text, mastery numeric, blocks int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH weak AS (
    SELECT c.id FROM public.concepts c
    LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = COALESCE(_user_id, auth.uid())
    WHERE COALESCE(m.mastery, 0) < 0.6 AND COALESCE(m.attempts, 0) > 0
  ),
  blockers AS (
    SELECT e.from_concept AS pid, COUNT(DISTINCT e.to_concept) AS blocks
    FROM public.concept_edges e JOIN weak w ON w.id = e.to_concept
    WHERE e.relation = 'prerequisite'
    GROUP BY e.from_concept
    HAVING COUNT(DISTINCT e.to_concept) >= 2
  )
  SELECT p.id, p.slug, p.title,
         COALESCE(m.mastery, 0) AS mastery,
         b.blocks::int
  FROM blockers b
  JOIN public.concepts p ON p.id = b.pid
  LEFT JOIN public.user_concept_mastery m ON m.concept_id = p.id AND m.user_id = COALESCE(_user_id, auth.uid())
  WHERE COALESCE(m.mastery, 0) < 0.7
  ORDER BY b.blocks DESC, COALESCE(m.mastery, 0) ASC
  LIMIT GREATEST(1, _limit);
$$;

-- 5) Personalized insights: per-subject mastery, strongest, top blockers
CREATE OR REPLACE FUNCTION public.get_learning_insights(_user_id uuid DEFAULT auth.uid())
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _subjects jsonb;
  _strongest text;
  _weakest text;
  _blockers jsonb;
  _overall numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(x) ORDER BY x.mastery DESC), '[]'::jsonb)
  INTO _subjects
  FROM (
    SELECT c.subject,
           ROUND(AVG(COALESCE(m.mastery, 0))::numeric, 3) AS mastery,
           COUNT(*)::int AS total,
           SUM(CASE WHEN COALESCE(m.status,'not_started') = 'mastered' THEN 1 ELSE 0 END)::int AS mastered
    FROM public.concepts c
    LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = _uid
    GROUP BY c.subject
  ) x;

  SELECT (x->>'subject') INTO _strongest FROM jsonb_array_elements(_subjects) x LIMIT 1;
  SELECT (x->>'subject') INTO _weakest
  FROM jsonb_array_elements(_subjects) x
  ORDER BY (x->>'mastery')::numeric ASC LIMIT 1;

  SELECT ROUND(AVG(COALESCE(m.mastery,0))::numeric, 3) INTO _overall
  FROM public.concepts c
  LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = _uid;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'slug', slug, 'title', title, 'mastery', mastery, 'blocks', blocks
  )), '[]'::jsonb)
  INTO _blockers
  FROM public.find_root_blockers(_uid, 5);

  RETURN jsonb_build_object(
    'overall_mastery', COALESCE(_overall, 0),
    'subjects', _subjects,
    'strongest_subject', _strongest,
    'weakest_subject', _weakest,
    'root_blockers', _blockers
  );
END; $$;
