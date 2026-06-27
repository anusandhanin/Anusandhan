
DROP FUNCTION IF EXISTS public.submit_quiz_attempt(uuid, jsonb, int);

CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  _quiz_id uuid,
  _answers jsonb,
  _duration_seconds int DEFAULT 0
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _quiz RECORD;
  _q RECORD;
  _correct int := 0;
  _total int := 0;
  _score numeric := 0;
  _picked int;
  _attempt_id uuid;
  _correct_map jsonb := '{}'::jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _quiz FROM public.quizzes WHERE id = _quiz_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quiz not found'; END IF;

  FOR _q IN SELECT id, correct_index FROM public.questions WHERE quiz_id = _quiz_id LOOP
    _total := _total + 1;
    _correct_map := _correct_map || jsonb_build_object(_q.id::text, _q.correct_index);
    BEGIN
      _picked := NULLIF((_answers ->> _q.id::text), '')::int;
    EXCEPTION WHEN OTHERS THEN _picked := NULL;
    END;
    IF _picked IS NULL THEN
      CONTINUE;
    ELSIF _picked = _q.correct_index THEN
      _correct := _correct + 1;
      _score := _score + COALESCE(_quiz.marks_per_question, 1);
    ELSE
      _score := _score - COALESCE(_quiz.negative_marking, 0);
    END IF;
  END LOOP;

  INSERT INTO public.quiz_attempts (user_id, quiz_id, score, correct_count, total_count, duration_seconds, answers)
  VALUES (_uid, _quiz_id, _score, _correct, _total, GREATEST(0, COALESCE(_duration_seconds, 0)), COALESCE(_answers, '{}'::jsonb))
  RETURNING id INTO _attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', _attempt_id,
    'score', _score,
    'correct_count', _correct,
    'total_count', _total,
    'correct_answers', _correct_map
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) TO authenticated;
