
-- =========================================================================
-- MFA STATUS
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.admin_mfa_status (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enrolled BOOLEAN NOT NULL DEFAULT false,
  factor_count INTEGER NOT NULL DEFAULT 0,
  first_enrolled_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_mfa_status TO authenticated;
GRANT ALL ON public.admin_mfa_status TO service_role;
ALTER TABLE public.admin_mfa_status ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own mfa status" ON public.admin_mfa_status
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin can read all mfa status" ON public.admin_mfa_status
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- =========================================================================
-- STEP-UP VERIFICATIONS  (5-minute window)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.admin_step_up_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('password','totp','mfa')),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '5 minutes'),
  consumed_at TIMESTAMPTZ,
  ip TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_step_up_user_active
  ON public.admin_step_up_verifications (user_id, expires_at DESC)
  WHERE consumed_at IS NULL;

GRANT SELECT ON public.admin_step_up_verifications TO authenticated;
GRANT ALL ON public.admin_step_up_verifications TO service_role;
ALTER TABLE public.admin_step_up_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own step-up rows" ON public.admin_step_up_verifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Helper: verify a fresh, unconsumed step-up exists for a user.
CREATE OR REPLACE FUNCTION public.has_fresh_step_up(_user_id UUID, _max_age_seconds INT DEFAULT 300)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_step_up_verifications
    WHERE user_id = _user_id
      AND consumed_at IS NULL
      AND verified_at > now() - make_interval(secs => _max_age_seconds)
      AND expires_at > now()
  );
$$;

-- =========================================================================
-- ADMIN NOTIFICATIONS QUEUE  (in-app + email dispatch)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('in_app','email','both')) DEFAULT 'both',
  category TEXT NOT NULL CHECK (category IN (
    'role_change','super_admin_promoted','new_login','new_device',
    'session_revoked','password_reset_forced','mfa_enrolled','mfa_removed'
  )),
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  email_status TEXT CHECK (email_status IN ('pending','sent','skipped','failed')) DEFAULT 'pending',
  email_dispatched_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_admin_notif_user_unread
  ON public.admin_notifications (user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_admin_notif_email_pending
  ON public.admin_notifications (email_status, created_at) WHERE email_status = 'pending';

GRANT SELECT, UPDATE ON public.admin_notifications TO authenticated;
GRANT ALL ON public.admin_notifications TO service_role;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notifications read"
  ON public.admin_notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "own notifications mark read"
  ON public.admin_notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- =========================================================================
-- KNOWN DEVICES  (new-device sign-in detection)
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.admin_known_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fingerprint_hash TEXT NOT NULL,
  user_agent_summary TEXT,
  ip_hint TEXT,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, fingerprint_hash)
);
GRANT SELECT ON public.admin_known_devices TO authenticated;
GRANT ALL ON public.admin_known_devices TO service_role;
ALTER TABLE public.admin_known_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own devices" ON public.admin_known_devices
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- =========================================================================
-- SESSION REVOCATION AUDIT
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.admin_session_revocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  target_id UUID NOT NULL REFERENCES auth.users(id),
  scope TEXT NOT NULL CHECK (scope IN ('single','others','global','password_reset')),
  session_id UUID,
  reason TEXT,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_session_revocations TO authenticated;
GRANT ALL ON public.admin_session_revocations TO service_role;
ALTER TABLE public.admin_session_revocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin can read revocations" ON public.admin_session_revocations
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- =========================================================================
-- EXTEND role_audit_log ACTION CHECK to cover new action types
-- =========================================================================
DO $$
DECLARE
  _cname TEXT;
BEGIN
  SELECT conname INTO _cname
    FROM pg_constraint
   WHERE conrelid = 'public.role_audit_log'::regclass
     AND contype = 'c'
     AND pg_get_constraintdef(oid) ILIKE '%action%';
  IF _cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.role_audit_log DROP CONSTRAINT %I', _cname);
  END IF;
  ALTER TABLE public.role_audit_log
    ADD CONSTRAINT role_audit_log_action_check
    CHECK (action IN (
      'grant','revoke','invite_create','invite_revoke','invite_accept',
      'session_revoke','all_sessions_revoke','force_password_reset',
      'mfa_enrolled','mfa_removed','step_up','bootstrap'
    ));
END $$;

-- =========================================================================
-- HELPERS: has admin+ role
-- =========================================================================
CREATE OR REPLACE FUNCTION public.is_admin_or_higher(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin','super_admin')
  );
$$;
