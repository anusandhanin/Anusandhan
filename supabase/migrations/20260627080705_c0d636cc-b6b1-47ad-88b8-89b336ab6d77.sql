
-- 1) profiles: restrict to own + admin
DROP POLICY IF EXISTS profiles_select_all ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY profiles_select_admin ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 2) quiz_attempts: own-only reads
DROP POLICY IF EXISTS attempts_select_own_or_leaderboard ON public.quiz_attempts;
CREATE POLICY attempts_select_own ON public.quiz_attempts
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY attempts_select_admin ON public.quiz_attempts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 3) user_xp: only definer functions write
DROP POLICY IF EXISTS "Users update own xp" ON public.user_xp;
DROP POLICY IF EXISTS "Users upsert own xp" ON public.user_xp;

-- 4) xp_events: only definer functions insert
DROP POLICY IF EXISTS "Users insert own xp events" ON public.xp_events;

-- 5) Recreate weekly_leaderboard as a security-definer view so it can read
--    xp_events and profile names regardless of the caller's RLS.
DROP VIEW IF EXISTS public.weekly_leaderboard;
CREATE VIEW public.weekly_leaderboard
WITH (security_invoker = false) AS
SELECT e.user_id,
       COALESCE(p.full_name, 'Learner'::text) AS full_name,
       p.avatar_url,
       sum(e.amount)::int AS weekly_xp,
       count(*)::int AS events
FROM public.xp_events e
LEFT JOIN public.profiles p ON p.id = e.user_id
WHERE e.created_at >= (now() - interval '7 days') AND e.amount > 0
GROUP BY e.user_id, p.full_name, p.avatar_url;
GRANT SELECT ON public.weekly_leaderboard TO authenticated, anon;

-- 6) Fix mutable search_path on level_for_xp
ALTER FUNCTION public.level_for_xp(integer) SET search_path = public;

-- 7) Lock down SECURITY DEFINER functions: revoke EXECUTE from public/authenticated.
--    has_role must stay callable because it's used inside RLS policies.
REVOKE EXECUTE ON FUNCTION public.award_xp(uuid, integer, text, jsonb) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.update_streak(uuid) FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.on_quiz_attempt_gamify() FROM PUBLIC, authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, authenticated, anon;
