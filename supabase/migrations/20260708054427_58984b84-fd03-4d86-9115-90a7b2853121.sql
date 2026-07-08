
-- Remove the overly-broad SELECT policy that exposed correct_index/explanation
DROP POLICY IF EXISTS questions_select_authenticated ON public.questions;

-- Restrict enqueue_ingestion_job: only service_role may call it.
-- The pipeline worker uses supabaseAdmin (service role). Admin UI writes
-- go through content_ingestion_jobs RLS ("Admins manage jobs") directly.
REVOKE EXECUTE ON FUNCTION public.enqueue_ingestion_job(uuid, text, integer, jsonb) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_ingestion_job(uuid, text, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enqueue_ingestion_job(uuid, text, integer, jsonb) TO service_role;
