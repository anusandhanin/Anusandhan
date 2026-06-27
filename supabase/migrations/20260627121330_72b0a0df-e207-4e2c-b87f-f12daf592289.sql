
DROP VIEW IF EXISTS public.questions_public;

CREATE OR REPLACE FUNCTION public.get_quiz_questions(_quiz_id uuid)
RETURNS TABLE (id uuid, quiz_id uuid, question text, options jsonb, explanation text, sort_order int)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.id, q.quiz_id, q.question, q.options, q.explanation, q.sort_order
  FROM public.questions q
  WHERE q.quiz_id = _quiz_id
  ORDER BY q.sort_order;
$$;

REVOKE EXECUTE ON FUNCTION public.get_quiz_questions(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quiz_questions(uuid) TO authenticated;
