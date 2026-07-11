/**
 * Season / campaign server functions (P23.1).
 * Public read for the currently-active seasonal campaign, plus an
 * admin-gated list for the campaign management console.
 */
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { resolveActiveSeason, type Campaign, type ResolvedSeason } from "@/integrations/referrals";

function serverPublic() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    },
  );
}

export const getActiveSeason = createServerFn({ method: "GET" }).handler(
  async (): Promise<ResolvedSeason> => {
    const supabase = serverPublic();
    const { data } = await supabase
      .from("referral_campaigns")
      .select("*")
      .eq("active", true);
    return resolveActiveSeason((data ?? []) as unknown as Campaign[]);
  },
);

export interface AdminCampaignRow {
  key: string;
  name: string;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  season_key: string | null;
  reward_multiplier: number | null;
  badge_slug: string | null;
}

export const adminListCampaigns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminCampaignRow[]> => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { data } = await context.supabase
      .from("referral_campaigns")
      .select("key,name,active,starts_at,ends_at,season_key,reward_multiplier,badge_slug")
      .order("active", { ascending: false })
      .order("starts_at", { ascending: false });
    return (data ?? []) as unknown as AdminCampaignRow[];
  });
