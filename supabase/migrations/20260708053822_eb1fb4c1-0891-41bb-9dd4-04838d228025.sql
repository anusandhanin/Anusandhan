
-- Add authenticated SELECT policy for questions belonging to accessible quizzes
CREATE POLICY questions_select_authenticated ON public.questions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.quizzes q
      WHERE q.id = questions.quiz_id
    )
  );

-- Revoke EXECUTE from anon on user-scoped SECURITY DEFINER functions.
-- These all require an authenticated user (check auth.uid() or admin role)
-- and should never be callable by anonymous callers.
REVOKE EXECUTE ON FUNCTION public.bulk_promote_extracted_pyqs(uuid[]) FROM anon;
REVOKE EXECUTE ON FUNCTION public.check_concept_prerequisites(text, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.enqueue_ingestion_job(uuid, text, integer, jsonb) FROM anon;
REVOKE EXECUTE ON FUNCTION public.find_root_blockers(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_concept_explanation(text, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_learning_insights(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_performance_snapshot(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_strong_topics(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_weak_topics(uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.ingest_pyq_session_mastery(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.lease_ingestion_jobs(integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.match_content_items(vector, integer, text, text, text[]) FROM anon;
REVOKE EXECUTE ON FUNCTION public.match_pdf_chunks(vector, uuid, integer, text[], integer, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.promote_extracted_pyq(uuid, uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.pyq_search_similar(vector, uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.pyq_unembedded_batch(integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.recompute_user_mastery(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.refresh_pyq_concept_weights(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.refresh_pyq_yearly_stats(uuid) FROM anon;
