
DROP VIEW IF EXISTS public.weekly_leaderboard;

CREATE OR REPLACE FUNCTION public.weekly_leaderboard()
RETURNS TABLE (
  user_id uuid,
  full_name text,
  avatar_url text,
  weekly_xp int,
  events int
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.user_id,
         COALESCE(p.full_name, 'Learner'::text) AS full_name,
         p.avatar_url,
         sum(e.amount)::int AS weekly_xp,
         count(*)::int AS events
  FROM public.xp_events e
  LEFT JOIN public.profiles p ON p.id = e.user_id
  WHERE e.created_at >= (now() - interval '7 days') AND e.amount > 0
  GROUP BY e.user_id, p.full_name, p.avatar_url
  ORDER BY weekly_xp DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.weekly_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.weekly_leaderboard() TO authenticated, anon;
