
DROP POLICY IF EXISTS questions_public_read ON public.questions;
CREATE POLICY questions_select_admin ON public.questions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
REVOKE SELECT ON public.questions FROM anon, authenticated;

CREATE OR REPLACE VIEW public.questions_public
WITH (security_invoker = false) AS
  SELECT id, quiz_id, question, options, explanation, sort_order
  FROM public.questions;
GRANT SELECT ON public.questions_public TO anon, authenticated;

DROP POLICY IF EXISTS attempts_insert_own ON public.quiz_attempts;
REVOKE INSERT, UPDATE, DELETE ON public.quiz_attempts FROM authenticated, anon;

CREATE OR REPLACE FUNCTION public.submit_quiz_attempt(
  _quiz_id uuid,
  _answers jsonb,
  _duration_seconds int DEFAULT 0
) RETURNS uuid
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
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _quiz FROM public.quizzes WHERE id = _quiz_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quiz not found'; END IF;

  FOR _q IN SELECT id, correct_index FROM public.questions WHERE quiz_id = _quiz_id LOOP
    _total := _total + 1;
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

  RETURN _attempt_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, int) TO authenticated;

DROP POLICY IF EXISTS "Users insert own badges" ON public.user_badges;
REVOKE INSERT, UPDATE, DELETE ON public.user_badges FROM authenticated, anon;

DROP POLICY IF EXISTS "Users manage own achievements" ON public.user_achievements;
CREATE POLICY "Users read own achievements" ON public.user_achievements
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
REVOKE INSERT, UPDATE, DELETE ON public.user_achievements FROM authenticated, anon;
