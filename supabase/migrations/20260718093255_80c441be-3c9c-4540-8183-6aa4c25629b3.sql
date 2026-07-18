
CREATE OR REPLACE FUNCTION public.role_rank(_role public.app_role)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE _role::text
    WHEN 'super_admin' THEN 100
    WHEN 'admin'       THEN 90
    WHEN 'moderator'   THEN 60
    WHEN 'editor'      THEN 40
    WHEN 'support'     THEN 30
    WHEN 'student'     THEN 10
    ELSE 0
  END
$$;

CREATE OR REPLACE FUNCTION public.highest_role(_user_id uuid)
RETURNS public.app_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY public.role_rank(role) DESC
  LIMIT 1
$$;

REVOKE EXECUTE ON FUNCTION public.role_rank(public.app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.highest_role(uuid) FROM anon;

-- Audit log
CREATE TABLE IF NOT EXISTS public.role_audit_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  target_id     uuid NOT NULL,
  target_email  text,
  action        text NOT NULL CHECK (action IN ('grant','revoke','invite','invite_accept','invite_revoke')),
  role          public.app_role NOT NULL,
  previous_role public.app_role,
  reason        text,
  ip            text,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.role_audit_log TO authenticated;
GRANT ALL ON public.role_audit_log TO service_role;
ALTER TABLE public.role_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "audit_read_admin" ON public.role_audit_log
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE OR REPLACE FUNCTION public.role_audit_log_readonly()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'role_audit_log is immutable';
END;
$$;

DROP TRIGGER IF EXISTS role_audit_log_no_update ON public.role_audit_log;
CREATE TRIGGER role_audit_log_no_update
BEFORE UPDATE OR DELETE ON public.role_audit_log
FOR EACH ROW EXECUTE FUNCTION public.role_audit_log_readonly();

-- Admin invitations
CREATE TABLE IF NOT EXISTS public.admin_invitations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email        text NOT NULL,
  role         public.app_role NOT NULL,
  invited_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  token        text NOT NULL UNIQUE,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked','expired')),
  expires_at   timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  created_at   timestamptz NOT NULL DEFAULT now(),
  accepted_at  timestamptz,
  accepted_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS admin_invitations_email_idx ON public.admin_invitations (lower(email));
CREATE INDEX IF NOT EXISTS admin_invitations_status_idx ON public.admin_invitations (status);

GRANT SELECT ON public.admin_invitations TO authenticated;
GRANT ALL ON public.admin_invitations TO service_role;
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin_invitations_read_admin" ON public.admin_invitations
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- Seed: promote the first existing admin to super_admin so that tier is usable.
INSERT INTO public.user_roles (user_id, role)
SELECT user_id, 'super_admin'::public.app_role
FROM public.user_roles
WHERE role = 'admin'
ORDER BY id
LIMIT 1
ON CONFLICT (user_id, role) DO NOTHING;
