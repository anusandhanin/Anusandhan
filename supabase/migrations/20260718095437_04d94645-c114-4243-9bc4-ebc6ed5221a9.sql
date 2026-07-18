
DO $$
DECLARE
  _uid uuid;
  _existing int;
BEGIN
  SELECT COUNT(*) INTO _existing FROM public.user_roles WHERE role = 'super_admin';
  IF _existing > 0 THEN
    RAISE NOTICE 'Super Admin already exists; skipping bootstrap.';
    RETURN;
  END IF;

  SELECT id INTO _uid FROM auth.users WHERE lower(email) = 'imsunil0202@gmail.com' LIMIT 1;
  IF _uid IS NULL THEN
    RAISE NOTICE 'Target user not found; skipping bootstrap.';
    RETURN;
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (_uid, 'super_admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.role_audit_log (actor_id, target_id, action, role, previous_role, reason)
  VALUES (_uid, _uid, 'grant', 'super_admin', NULL, 'One-time bootstrap of first Super Admin');
END $$;
