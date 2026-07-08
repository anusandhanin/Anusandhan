// Public server function for the weekly leaderboard.
// weekly_leaderboard() is a service-only SECURITY DEFINER RPC (it aggregates
// across every user), so we invoke it here via the admin client. Only safe
// aggregate columns are surfaced to the browser.

import { createServerFn } from "@tanstack/react-start";

export type WeeklyLeaderboardRow = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  xp: number;
  streak: number;
  rank: number;
};

export const getWeeklyLeaderboard = createServerFn({ method: "GET" }).handler(
  async (): Promise<WeeklyLeaderboardRow[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("weekly_leaderboard");
    if (error) throw new Error(error.message);
    return ((data ?? []) as WeeklyLeaderboardRow[]).slice(0, 50);
  },
);
