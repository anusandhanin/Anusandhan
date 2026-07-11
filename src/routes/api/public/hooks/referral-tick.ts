/**
 * Nightly cron endpoint for the Referral platform (P23).
 *
 * - Re-runs qualification for every non-terminal invite.
 * - Rebuilds leaderboard snapshots for the primary scopes/periods.
 *
 * Auth: `/api/public/*` bypasses the site auth wall. We additionally
 * require the Supabase anon key in an `apikey` header (project convention
 * for cron endpoints — see `schedule-jobs-modern`).
 */

import { createFileRoute } from "@tanstack/react-router";
import {
  activeCampaign,
  evaluateQualification,
  levelFor,
  rankRows,
  resolveRewards,
  seasonKey,
  summarizeRewards,
  type AmbassadorLevel,
  type Campaign,
  type LeaderboardRow,
  type RefereeActivity,
  type Reward,
} from "@/integrations/referrals";

async function processInvite(supabaseAdmin: any, invite: any, campaigns: Campaign[], levels: AmbassadorLevel[]) {
  if (!invite.signup_user_id) return;
  const signupUserId = invite.signup_user_id as string;
  const inviterId = invite.inviter_id as string;

  const [profileRes, examRes, sessionsRes, quizRes] = await Promise.all([
    supabaseAdmin.from("profiles").select("id,onboarding_completed_at,email_confirmed_at").eq("id", signupUserId).maybeSingle(),
    supabaseAdmin.from("user_exam_selection").select("user_id").eq("user_id", signupUserId).maybeSingle(),
    supabaseAdmin.from("learning_sessions").select("duration_seconds").eq("user_id", signupUserId),
    supabaseAdmin.from("quiz_attempts").select("id", { count: "exact", head: true }).eq("user_id", signupUserId),
  ]);

  const profile = profileRes.data as any;
  const studyMinutes = Math.floor(
    ((sessionsRes.data ?? []) as any[]).reduce((s, r) => s + (Number(r.duration_seconds) || 0), 0) / 60,
  );
  const activity: RefereeActivity = {
    emailVerified: !!profile?.email_confirmed_at,
    onboardingComplete: !!profile?.onboarding_completed_at,
    examSelected: !!examRes.data,
    studyMinutes,
    quizAttempts: quizRes.count ?? 0,
    isPremium: false,
  };
  const campaign = activeCampaign(campaigns);
  const q = evaluateQualification(activity, campaign?.rules);
  if (!q.qualified) return;

  const qCount = await supabaseAdmin
    .from("referral_invites")
    .select("id", { count: "exact", head: true })
    .eq("inviter_id", inviterId)
    .in("invite_status", ["qualified", "rewarded"]);
  const level = levelFor((qCount.count ?? 0) + 1, levels);
  const rewards: Reward[] = resolveRewards("qualified", campaign, level);

  await supabaseAdmin
    .from("referral_invites")
    .update({ invite_status: "rewarded", completed_at: new Date().toISOString() })
    .eq("id", invite.id);

  if (rewards.length) {
    await supabaseAdmin.from("referral_rewards").insert(
      rewards.map((r) => ({
        referral_id: invite.id,
        user_id: inviterId,
        reward_type: r.type,
        reward_value: r.value,
        status: "granted",
        meta: { reason: r.reason ?? null, cron: true },
      })),
    );
  }

  const summary = summarizeRewards(rewards);
  const prog = await supabaseAdmin
    .from("referral_progress")
    .select("qualified,rewarded,premium_days_earned,ai_credits_earned")
    .eq("user_id", inviterId)
    .maybeSingle();
  const cur = prog.data ?? { qualified: 0, rewarded: 0, premium_days_earned: 0, ai_credits_earned: 0 };
  const nextQualified = (cur.qualified ?? 0) + 1;
  await supabaseAdmin.from("referral_progress").upsert({
    user_id: inviterId,
    qualified: nextQualified,
    rewarded: (cur.rewarded ?? 0) + 1,
    premium_days_earned: (cur.premium_days_earned ?? 0) + summary.premiumDays,
    ai_credits_earned: (cur.ai_credits_earned ?? 0) + summary.aiCredits,
    current_level: levelFor(nextQualified, levels).key,
  });

  await supabaseAdmin.from("referral_events").insert([
    { user_id: inviterId, referral_id: invite.id, name: "qualified_referral", properties: { rewards } },
    { user_id: inviterId, referral_id: invite.id, name: "reward_granted", properties: { rewards } },
  ]);
}

async function rebuildLeaderboards(supabaseAdmin: any) {
  const { data: progressRows } = await supabaseAdmin
    .from("referral_progress")
    .select("user_id,qualified,current_level")
    .order("qualified", { ascending: false })
    .limit(500);
  const ids = (progressRows ?? []).map((r: any) => r.user_id);
  const { data: profiles } = ids.length
    ? await supabaseAdmin.from("profiles").select("id,full_name,avatar_url").in("id", ids)
    : { data: [] as any[] };
  const profileMap = new Map<string, any>((profiles ?? []).map((p: any) => [p.id, p]));

  const rows: LeaderboardRow[] = (progressRows ?? []).map((r: any) => ({
    user_id: r.user_id,
    name: profileMap.get(r.user_id)?.full_name ?? null,
    avatar_url: profileMap.get(r.user_id)?.avatar_url ?? null,
    level: r.current_level ?? "explorer",
    qualified_referrals: r.qualified ?? 0,
    rank: 0,
  }));
  const ranked = rankRows(rows);
  const now = new Date().toISOString();
  const season = seasonKey();

  const scopes: Array<{ scope: string; period: string; season?: string }> = [
    { scope: "global", period: "all_time" },
    { scope: "global", period: "monthly" },
    { scope: "global", period: "weekly" },
    { scope: "global", period: "current_season", season },
  ];
  for (const s of scopes) {
    await supabaseAdmin.from("leaderboard_snapshots").insert({
      scope: s.scope,
      scope_value: null,
      period: s.period,
      season: s.season ?? null,
      snapshot_at: now,
      rows: ranked,
      meta: { count: ranked.length },
    });
  }
}

export const Route = createFileRoute("/api/public/hooks/referral-tick")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = request.headers.get("apikey") ?? request.headers.get("x-api-key");
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!expected || apiKey !== expected) {
          return new Response(JSON.stringify({ error: "unauthorized" }), {
            status: 401,
            headers: { "content-type": "application/json" },
          });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const [{ data: campaigns }, { data: levels }, { data: pending }] = await Promise.all([
          supabaseAdmin.from("referral_campaigns").select("*"),
          supabaseAdmin.from("student_ambassador_levels").select("*").order("sort_order"),
          supabaseAdmin
            .from("referral_invites")
            .select("id,inviter_id,signup_user_id,invite_status")
            .in("invite_status", ["signed_up", "under_review"])
            .not("signup_user_id", "is", null)
            .limit(500),
        ]);

        let processed = 0;
        for (const inv of (pending ?? []) as any[]) {
          try {
            await processInvite(supabaseAdmin, inv, (campaigns ?? []) as Campaign[], (levels ?? []) as AmbassadorLevel[]);
            processed++;
          } catch (e) {
            console.error("[referral-tick] invite failed", inv.id, e);
          }
        }

        try {
          await rebuildLeaderboards(supabaseAdmin);
        } catch (e) {
          console.error("[referral-tick] leaderboard rebuild failed", e);
        }

        return Response.json({ ok: true, processed });
      },
    },
  },
});
