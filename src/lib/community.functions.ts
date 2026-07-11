/**
 * P23.1 community server functions.
 */

import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

function serverPublic() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    },
  );
}

export interface CommunitySummary {
  id: string;
  kind: string;
  name: string;
  slug: string;
}

export const getMyCommunities = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CommunitySummary[]> => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("community_memberships")
      .select("community_id, communities(id,kind,name,slug)")
      .eq("user_id", userId);
    return (data ?? [])
      .map((row) => {
        const c = (row as unknown as { communities: CommunitySummary | null }).communities;
        return c ? { id: c.id, kind: c.kind, name: c.name, slug: c.slug } : null;
      })
      .filter((x): x is CommunitySummary => x !== null);
  });

export interface CommunityStats {
  communityId: string;
  kind: string;
  name: string;
  memberCount: number;
  qualifiedReferrals: number;
}

export const getCommunityBySlug = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => input)
  .handler(async ({ data }): Promise<CommunityStats | null> => {
    const supabase = serverPublic();
    const { data: rows } = await supabase.rpc("get_community_stats", {
      _slug: data.slug,
    });
    if (!rows || (Array.isArray(rows) && rows.length === 0)) return null;
    const row = Array.isArray(rows) ? rows[0] : rows;
    const r = row as {
      community_id: string;
      kind: string;
      name: string;
      member_count: number;
      qualified_referrals: number;
    };
    return {
      communityId: r.community_id,
      kind: r.kind,
      name: r.name,
      memberCount: r.member_count ?? 0,
      qualifiedReferrals: Number(r.qualified_referrals ?? 0),
    };
  });

export const listCommunities = createServerFn({ method: "GET" })
  .inputValidator((input: { kind?: string; limit?: number }) => input)
  .handler(async ({ data }): Promise<CommunitySummary[]> => {
    const supabase = serverPublic();
    let q = supabase.from("communities").select("id,kind,name,slug").limit(data.limit ?? 50);
    if (data.kind) q = q.eq("kind", data.kind);
    const { data: rows } = await q;
    return (rows ?? []) as CommunitySummary[];
  });
