
-- List a user's active auth sessions. Restricted to super_admin callers.
CREATE OR REPLACE FUNCTION public.admin_list_user_sessions(_user_id UUID)
RETURNS TABLE (
  id UUID,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  refreshed_at TIMESTAMPTZ,
  not_after TIMESTAMPTZ,
  user_agent TEXT,
  ip TEXT,
  aal TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: super_admin required';
  END IF;
  RETURN QUERY
    SELECT s.id,
           s.created_at,
           s.updated_at,
           s.refreshed_at,
           s.not_after,
           s.user_agent,
           host(s.ip)::text AS ip,
           s.aal::text
      FROM auth.sessions s
     WHERE s.user_id = _user_id
     ORDER BY COALESCE(s.refreshed_at, s.updated_at, s.created_at) DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_user_sessions(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_user_sessions(UUID) TO authenticated;

-- Revoke a single session by id. Restricted to super_admin.
CREATE OR REPLACE FUNCTION public.admin_revoke_session(_session_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: super_admin required';
  END IF;
  DELETE FROM auth.sessions WHERE id = _session_id;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_revoke_session(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_revoke_session(UUID) TO authenticated;

-- Record a step-up verification for the CURRENT caller.
-- (Server functions insert directly via service_role; this RPC provides a
-- fallback path when the caller wants to record from an authenticated context.)
CREATE OR REPLACE FUNCTION public.record_step_up(_method TEXT)
RETURNS TABLE (id UUID, expires_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _id UUID;
  _expires TIMESTAMPTZ;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _method NOT IN ('password','totp','mfa') THEN
    RAISE EXCEPTION 'Invalid step-up method: %', _method;
  END IF;
  IF NOT public.is_admin_or_higher(_uid) THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;
  INSERT INTO public.admin_step_up_verifications (user_id, method)
    VALUES (_uid, _method)
    RETURNING admin_step_up_verifications.id, admin_step_up_verifications.expires_at
    INTO _id, _expires;
  id := _id;
  expires_at := _expires;
  RETURN NEXT;
END;
$$;
REVOKE ALL ON FUNCTION public.record_step_up(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_step_up(TEXT) TO authenticated;
