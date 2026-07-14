
-- Revoke default PUBLIC EXECUTE on all SECURITY DEFINER functions in public,
-- then grant back only where required. Fixes anon/authenticated executable
-- SECURITY DEFINER linter warnings.

DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
END $$;

-- Public (anon) helpers: intentionally callable without auth.
GRANT EXECUTE ON FUNCTION public.get_community_stats(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_inviter_public(text) TO anon, authenticated;

-- Signed-in-user helpers called via user-scoped supabase client (RLS/has_role gated).
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_quiz_attempt(uuid, jsonb, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_quiz_questions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.match_content_items(vector, integer, text, text, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.match_pdf_chunks(vector, uuid, uuid, integer, text[], integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pyq_search_similar(vector, uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.promote_exam_intelligence(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rollback_exam_intelligence(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.promote_extracted_pyq(uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bulk_promote_extracted_pyqs(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_ingestion_job(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_ingestion_job(uuid, text, integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_community(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_streak(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.award_xp(uuid, integer, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ingest_pyq_session_mastery(uuid) TO authenticated;

-- Ensure all SECURITY DEFINER functions have an explicit search_path set
-- (fixes 0011_function_search_path_mutable for any that may lack it).
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND (p.proconfig IS NULL OR NOT (p.proconfig::text LIKE '%search_path=%'))
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.objid = p.oid AND d.deptype = 'e'
      )
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', r.sig);
  END LOOP;
END $$;
