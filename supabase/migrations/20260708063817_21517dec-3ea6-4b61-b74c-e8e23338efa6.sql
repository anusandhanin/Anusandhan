ALTER TABLE public.content_ingestion_jobs
  ADD COLUMN IF NOT EXISTS progress_percentage       integer     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS current_stage_label       text,
  ADD COLUMN IF NOT EXISTS estimated_remaining_secs  integer,
  ADD COLUMN IF NOT EXISTS last_heartbeat            timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_requested          boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cancelled_at              timestamptz,
  ADD COLUMN IF NOT EXISTS failure_category          text,
  ADD COLUMN IF NOT EXISTS failure_meta              jsonb,
  ADD COLUMN IF NOT EXISTS queue_wait_ms             integer,
  ADD COLUMN IF NOT EXISTS execution_ms              integer,
  ADD COLUMN IF NOT EXISTS heartbeat_latency_ms      integer;

CREATE INDEX IF NOT EXISTS content_ingestion_jobs_heartbeat_idx
  ON public.content_ingestion_jobs(last_heartbeat)
  WHERE status IN ('leased','running','retrying');

CREATE TABLE IF NOT EXISTS public.worker_metrics (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_name      text NOT NULL,
  job_id           uuid,
  outcome          text NOT NULL,
  failure_category text,
  queue_wait_ms    integer,
  execution_ms     integer,
  heartbeat_count  integer,
  retry_count      integer,
  meta             jsonb,
  created_at       timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.worker_metrics TO authenticated;
GRANT ALL ON public.worker_metrics TO service_role;

ALTER TABLE public.worker_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins can read worker metrics" ON public.worker_metrics;
CREATE POLICY "admins can read worker metrics"
  ON public.worker_metrics FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS worker_metrics_worker_created_idx
  ON public.worker_metrics(worker_name, created_at DESC);

CREATE OR REPLACE FUNCTION public.lease_ingestion_jobs(
  _limit integer DEFAULT 3,
  _lease_seconds integer DEFAULT 300
)
RETURNS SETOF public.content_ingestion_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _token uuid := gen_random_uuid();
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT id FROM public.content_ingestion_jobs
     WHERE cancel_requested = false
       AND (
         (status = 'queued' AND scheduled_at <= now())
         OR (
           status IN ('leased','running','retrying')
           AND COALESCE(last_heartbeat, leased_at) < now() - make_interval(secs => _lease_seconds)
         )
       )
     ORDER BY priority ASC, scheduled_at ASC
     LIMIT GREATEST(1, LEAST(_limit, 20))
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.content_ingestion_jobs j
     SET status         = 'leased',
         leased_at      = now(),
         lease_token    = _token,
         attempts       = j.attempts + 1,
         last_heartbeat = now(),
         updated_at     = now()
    FROM picked
   WHERE j.id = picked.id
  RETURNING j.*;
END $$;

CREATE OR REPLACE FUNCTION public.heartbeat_ingestion_job(
  _job_id uuid,
  _lease_token uuid,
  _percentage integer DEFAULT NULL,
  _stage_label text DEFAULT NULL,
  _estimated_remaining_secs integer DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _cancelled boolean;
BEGIN
  UPDATE public.content_ingestion_jobs
     SET last_heartbeat        = now(),
         status                = CASE WHEN status = 'leased' THEN 'running' ELSE status END,
         progress_percentage   = COALESCE(_percentage, progress_percentage),
         current_stage_label   = COALESCE(_stage_label, current_stage_label),
         estimated_remaining_secs = COALESCE(_estimated_remaining_secs, estimated_remaining_secs),
         updated_at            = now()
   WHERE id = _job_id
     AND lease_token = _lease_token
  RETURNING cancel_requested INTO _cancelled;
  RETURN COALESCE(NOT _cancelled, false);
END $$;

CREATE OR REPLACE FUNCTION public.cancel_ingestion_job(_job_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.content_ingestion_jobs
     SET cancel_requested = true,
         updated_at       = now()
   WHERE id = _job_id
     AND status IN ('queued','leased','running','retrying');
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.lease_ingestion_jobs(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.heartbeat_ingestion_job(uuid, uuid, integer, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_ingestion_job(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lease_ingestion_jobs(integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.heartbeat_ingestion_job(uuid, uuid, integer, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_ingestion_job(uuid) TO service_role, authenticated;