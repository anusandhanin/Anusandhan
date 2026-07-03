
REVOKE EXECUTE ON FUNCTION public.get_learning_timeline(int, text, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.generate_weekly_report(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.get_learning_timeline(int, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_weekly_report(uuid) TO authenticated;
