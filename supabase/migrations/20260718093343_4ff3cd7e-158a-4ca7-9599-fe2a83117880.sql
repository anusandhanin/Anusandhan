
CREATE OR REPLACE FUNCTION public.role_audit_log_readonly()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'role_audit_log is immutable';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.role_rank(public.app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.highest_role(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.role_rank(public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.highest_role(uuid) TO authenticated, service_role;
