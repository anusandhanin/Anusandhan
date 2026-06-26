
-- Recreate weekly leaderboard view with security_invoker (Postgres 15+)
DROP VIEW IF EXISTS public.weekly_leaderboard;
CREATE VIEW public.weekly_leaderboard
WITH (security_invoker = true) AS
SELECT
  e.user_id,
  COALESCE(p.full_name, 'Learner') AS full_name,
  p.avatar_url,
  SUM(e.amount)::int AS weekly_xp,
  COUNT(*)::int AS events
FROM public.xp_events e
LEFT JOIN public.profiles p ON p.id = e.user_id
WHERE e.created_at >= now() - INTERVAL '7 days' AND e.amount > 0
GROUP BY e.user_id, p.full_name, p.avatar_url;
GRANT SELECT ON public.weekly_leaderboard TO authenticated, anon;

-- Revoke execute on internal helpers from public/anon/authenticated; trigger owner still runs them
REVOKE ALL ON FUNCTION public.award_xp(uuid, int, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_streak(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.on_quiz_attempt_gamify() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.level_for_xp(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.level_for_xp(int) TO authenticated;
