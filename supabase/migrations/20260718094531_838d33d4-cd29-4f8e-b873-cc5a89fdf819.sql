CREATE OR REPLACE FUNCTION public.role_audit_compute_hash(
  _prev text, _ts timestamptz, _actor uuid, _target uuid,
  _action text, _role text, _prev_role text, _reason text
) RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT encode(
    extensions.digest(
      convert_to(
        COALESCE(_prev,'') || '|' ||
        COALESCE(to_char(_ts AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'') || '|' ||
        COALESCE(_actor::text,'') || '|' ||
        COALESCE(_target::text,'') || '|' ||
        COALESCE(_action,'') || '|' ||
        COALESCE(_role,'') || '|' ||
        COALESCE(_prev_role,'') || '|' ||
        COALESCE(_reason,''),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

ALTER TABLE public.role_audit_log
  ADD COLUMN IF NOT EXISTS previous_hash text,
  ADD COLUMN IF NOT EXISTS entry_hash    text,
  ADD COLUMN IF NOT EXISTS chain_seq     bigserial;

CREATE OR REPLACE FUNCTION public.role_audit_log_seal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _prev text;
BEGIN
  SELECT entry_hash INTO _prev
    FROM public.role_audit_log
   ORDER BY chain_seq DESC NULLS LAST, created_at DESC
   LIMIT 1;
  NEW.previous_hash := _prev;
  NEW.entry_hash := public.role_audit_compute_hash(
    _prev, NEW.created_at, NEW.actor_id, NEW.target_id,
    NEW.action, NEW.role::text, NEW.previous_role::text, NEW.reason
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS role_audit_log_seal_trg ON public.role_audit_log;
CREATE TRIGGER role_audit_log_seal_trg
  BEFORE INSERT ON public.role_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.role_audit_log_seal();

CREATE OR REPLACE FUNCTION public.role_audit_verify_chain(_limit int DEFAULT 500)
RETURNS TABLE(id uuid, ok boolean, expected text, actual text, chain_seq bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _prev text := NULL; _r record;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  FOR _r IN
    SELECT * FROM public.role_audit_log
    ORDER BY chain_seq ASC NULLS LAST, created_at ASC
    LIMIT GREATEST(_limit,1)
  LOOP
    expected := public.role_audit_compute_hash(
      _prev, _r.created_at, _r.actor_id, _r.target_id,
      _r.action, _r.role::text, _r.previous_role::text, _r.reason
    );
    actual := _r.entry_hash;
    id := _r.id;
    ok := (expected = actual);
    chain_seq := _r.chain_seq;
    RETURN NEXT;
    _prev := _r.entry_hash;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.role_audit_verify_chain(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.role_audit_verify_chain(int) TO authenticated;

-- Last-Super-Admin guard
CREATE OR REPLACE FUNCTION public.count_super_admins()
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT COUNT(*)::int FROM public.user_roles WHERE role='super_admin'; $$;
REVOKE ALL ON FUNCTION public.count_super_admins() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_super_admins() TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_last_super_admin_removal()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF OLD.role = 'super_admin' AND public.count_super_admins() <= 1 THEN
    RAISE EXCEPTION 'Cannot revoke the final Super Admin. At least one Super Admin must always exist.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS user_roles_super_admin_floor ON public.user_roles;
CREATE TRIGGER user_roles_super_admin_floor
  BEFORE DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_super_admin_removal();

CREATE OR REPLACE FUNCTION public.bootstrap_super_admin(_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _count int;
BEGIN
  SELECT public.count_super_admins() INTO _count;
  IF _count > 0 THEN RAISE EXCEPTION 'Bootstrap denied: a Super Admin already exists.'; END IF;
  IF auth.uid() IS NULL OR (auth.uid() <> _user_id AND NOT public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Bootstrap denied: not authorized.';
  END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (_user_id,'super_admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'user_id', _user_id);
END;
$$;
REVOKE ALL ON FUNCTION public.bootstrap_super_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bootstrap_super_admin(uuid) TO authenticated;

-- Feature flags
CREATE TABLE IF NOT EXISTS public.admin_feature_flags (
  key text PRIMARY KEY, enabled boolean NOT NULL DEFAULT false,
  description text, updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_feature_flags TO authenticated;
GRANT ALL ON public.admin_feature_flags TO service_role;
ALTER TABLE public.admin_feature_flags ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "feature_flags_read_auth" ON public.admin_feature_flags;
CREATE POLICY "feature_flags_read_auth" ON public.admin_feature_flags
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.admin_feature_flags (key, description, enabled) VALUES
  ('ask_raman_beta','Ask Raman conversational beta',false),
  ('learning_graph','Unified learning graph surfaces',true),
  ('mock_studio_ai','AI-generated mock exam scaffolding',false),
  ('ocr_pipeline','PDF OCR + extraction pipeline',true),
  ('payments','Payment / subscription features',false),
  ('analytics_v2','New analytics dashboards',false),
  ('impersonation','Super-admin impersonation (safe mode)',false)
ON CONFLICT (key) DO NOTHING;

-- Impersonation sessions
CREATE TABLE IF NOT EXISTS public.admin_impersonation_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text, ip text, user_agent text,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
GRANT SELECT ON public.admin_impersonation_sessions TO authenticated;
GRANT ALL ON public.admin_impersonation_sessions TO service_role;
ALTER TABLE public.admin_impersonation_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "impersonation_read_admin" ON public.admin_impersonation_sessions;
CREATE POLICY "impersonation_read_admin" ON public.admin_impersonation_sessions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX IF NOT EXISTS admin_impersonation_actor_idx
  ON public.admin_impersonation_sessions(actor_id, started_at DESC);

-- Security events
CREATE TABLE IF NOT EXISTS public.admin_security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  event_type text NOT NULL CHECK (event_type IN (
    'auth_failed','forbidden','invitation_abuse','invitation_expired',
    'suspicious_ip','role_escalation_attempt','permission_denied',
    'impersonation_start','impersonation_end'
  )),
  capability text, ip text, user_agent text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_security_events TO authenticated;
GRANT ALL ON public.admin_security_events TO service_role;
ALTER TABLE public.admin_security_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "security_events_read_admin" ON public.admin_security_events;
CREATE POLICY "security_events_read_admin" ON public.admin_security_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX IF NOT EXISTS admin_security_events_created_idx
  ON public.admin_security_events(created_at DESC);
CREATE INDEX IF NOT EXISTS admin_security_events_type_idx
  ON public.admin_security_events(event_type, created_at DESC);

-- Overview counts
CREATE OR REPLACE FUNCTION public.admin_overview_counts()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE _out jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
          OR public.has_role(auth.uid(),'moderator') OR public.has_role(auth.uid(),'editor')
          OR public.has_role(auth.uid(),'support')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  SELECT jsonb_build_object(
    'users',(SELECT COUNT(*) FROM auth.users),
    'super_admins',(SELECT COUNT(*) FROM public.user_roles WHERE role='super_admin'),
    'admins',(SELECT COUNT(*) FROM public.user_roles WHERE role='admin'),
    'moderators',(SELECT COUNT(*) FROM public.user_roles WHERE role='moderator'),
    'editors',(SELECT COUNT(*) FROM public.user_roles WHERE role='editor'),
    'support',(SELECT COUNT(*) FROM public.user_roles WHERE role='support'),
    'pending_invites',(SELECT COUNT(*) FROM public.admin_invitations WHERE status='pending'),
    'recent_role_changes',(SELECT COUNT(*) FROM public.role_audit_log WHERE created_at > now() - interval '7 days'),
    'failed_authorizations',(SELECT COUNT(*) FROM public.admin_security_events
                             WHERE event_type IN ('forbidden','permission_denied','role_escalation_attempt')
                               AND created_at > now() - interval '7 days')
  ) INTO _out;
  RETURN _out;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_overview_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_overview_counts() TO authenticated;

-- Backfill audit chain
DO $$
DECLARE _r record; _prev text := NULL; _hash text;
BEGIN
  FOR _r IN
    SELECT * FROM public.role_audit_log
    WHERE entry_hash IS NULL
    ORDER BY created_at ASC
  LOOP
    _hash := public.role_audit_compute_hash(
      _prev, _r.created_at, _r.actor_id, _r.target_id,
      _r.action, _r.role::text, _r.previous_role::text, _r.reason
    );
    ALTER TABLE public.role_audit_log DISABLE TRIGGER role_audit_log_no_update;
    UPDATE public.role_audit_log SET previous_hash = _prev, entry_hash = _hash WHERE id = _r.id;
    ALTER TABLE public.role_audit_log ENABLE TRIGGER role_audit_log_no_update;
    _prev := _hash;
  END LOOP;
END $$;