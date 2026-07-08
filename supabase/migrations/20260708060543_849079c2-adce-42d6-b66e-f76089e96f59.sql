-- Slice: harden SECURITY DEFINER functions callable by authenticated (linter 0029).
-- Two-part fix:
--   (a) User-scoped helper RPCs → SECURITY INVOKER so RLS applies as the caller.
--   (b) Admin/service RPCs → keep DEFINER but revoke EXECUTE from authenticated,
--       leaving service_role as the only caller. Application code now reaches
--       these through supabaseAdmin.

-- ---------- (a) User-scoped: switch to SECURITY INVOKER ----------
ALTER FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.find_root_blockers(_user_id uuid, _limit integer) SECURITY INVOKER;
ALTER FUNCTION public.generate_weekly_report(_user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_concept_explanation(_slug text, _user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_learning_insights(_user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_learning_timeline(_limit integer, _subject text, _user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_performance_snapshot(_user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_raman_next_best_action(_user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.get_strong_topics(_user_id uuid, _limit integer) SECURITY INVOKER;
ALTER FUNCTION public.get_weak_topics(_user_id uuid, _limit integer) SECURITY INVOKER;
ALTER FUNCTION public.recompute_user_mastery(_user_id uuid) SECURITY INVOKER;
ALTER FUNCTION public.compute_raman_priority_scores(_user_id uuid) SECURITY INVOKER;

-- ---------- (b) Admin/service-only: revoke authenticated EXECUTE ----------
DO $$
DECLARE
  sig text;
  admin_only text[] := ARRAY[
    'public.bulk_promote_extracted_pyqs(_item_ids uuid[])',
    'public.promote_extracted_pyq(_item_id uuid, _exam_id_override uuid, _paper_id_override uuid)',
    'public.lease_ingestion_jobs(_limit integer, _lease_seconds integer)',
    'public.pyq_unembedded_batch(_limit integer)',
    'public.refresh_pyq_concept_weights(_exam_id uuid)',
    'public.refresh_pyq_yearly_stats(_exam_id uuid)',
    'public.pyq_search_similar(_query_embedding vector, _exam_id uuid, _limit integer)',
    'public.match_content_items(query_embedding vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[])',
    'public.match_pdf_chunks(_query_embedding vector, _document_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer)',
    'public.ingest_pyq_session_mastery(_session_id uuid)',
    'public.get_quiz_questions(_quiz_id uuid)',
    'public.submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer)',
    'public.weekly_leaderboard()'
  ];
BEGIN
  FOREACH sig IN ARRAY admin_only LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', sig);
  END LOOP;
END $$;