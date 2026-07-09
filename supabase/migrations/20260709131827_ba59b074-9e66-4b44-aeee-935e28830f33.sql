
-- Agent Runtime: durable job queue for long-running Raman workflows

CREATE TABLE IF NOT EXISTS public.agent_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workflow TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','paused','completed','failed','cancelled','awaiting_user')),
  current_step TEXT,
  current_step_index INTEGER NOT NULL DEFAULT 0,
  total_steps INTEGER NOT NULL DEFAULT 1,
  progress NUMERIC NOT NULL DEFAULT 0,
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  output JSONB,
  output_link TEXT,
  error JSONB,
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,
  priority INTEGER NOT NULL DEFAULT 0,
  lease_owner TEXT,
  lease_expires_at TIMESTAMPTZ,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  eta TIMESTAMPTZ,
  duration_ms INTEGER,
  tokens_used INTEGER NOT NULL DEFAULT 0,
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_jobs_user_status_idx
  ON public.agent_jobs (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_jobs_lease_idx
  ON public.agent_jobs (status, scheduled_for)
  WHERE status IN ('queued','running');

GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_jobs TO authenticated;
GRANT ALL ON public.agent_jobs TO service_role;

ALTER TABLE public.agent_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own agent jobs"
  ON public.agent_jobs FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own agent jobs"
  ON public.agent_jobs FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own agent jobs"
  ON public.agent_jobs FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own agent jobs"
  ON public.agent_jobs FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.agent_job_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.agent_jobs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  step TEXT,
  message TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_job_events_job_idx
  ON public.agent_job_events (job_id, created_at DESC);

GRANT SELECT ON public.agent_job_events TO authenticated;
GRANT ALL ON public.agent_job_events TO service_role;

ALTER TABLE public.agent_job_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own agent job events"
  ON public.agent_job_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.agent_jobs_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS agent_jobs_touch ON public.agent_jobs;
CREATE TRIGGER agent_jobs_touch
  BEFORE UPDATE ON public.agent_jobs
  FOR EACH ROW EXECUTE FUNCTION public.agent_jobs_touch_updated_at();

-- Atomic lease: claim up to _limit runnable jobs
CREATE OR REPLACE FUNCTION public.lease_agent_jobs(_owner TEXT, _limit INT, _lease_seconds INT DEFAULT 120)
RETURNS SETOF public.agent_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  WITH cte AS (
    SELECT id FROM public.agent_jobs
    WHERE scheduled_for <= now()
      AND (
        status = 'queued'
        OR (status = 'running' AND (lease_expires_at IS NULL OR lease_expires_at < now()))
      )
    ORDER BY priority DESC, scheduled_for ASC
    LIMIT _limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.agent_jobs j
  SET status = 'running',
      lease_owner = _owner,
      lease_expires_at = now() + make_interval(secs => _lease_seconds),
      started_at = COALESCE(j.started_at, now())
  FROM cte
  WHERE j.id = cte.id
  RETURNING j.*;
END; $$;

REVOKE ALL ON FUNCTION public.lease_agent_jobs(TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lease_agent_jobs(TEXT, INT, INT) TO service_role;
