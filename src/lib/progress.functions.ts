// Phase 7.0 — Academic Progress & Achievement System.
// Composition-first: reads existing user_xp / user_streaks / learner_stats /
// achievements / badges / learning_events. No new schema, no parallel tracking.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = {
  supabase: import("@supabase/supabase-js").SupabaseClient;
  userId: string;
};

// Academic level tiers. Names are earned, not gimmicky.
export const LEVEL_TIERS: { min: number; title: string }[] = [
  { min: 1, title: "Explorer" },
  { min: 5, title: "Learner" },
  { min: 10, title: "Scholar" },
  { min: 20, title: "Researcher" },
  { min: 40, title: "Master" },
  { min: 60, title: "Achiever" },
  { min: 80, title: "Mentor" },
  { min: 100, title: "Anusandhan Fellow" },
];

// XP curve: quadratic, ~100 XP per level early, grows gently.
export function xpForLevel(level: number): number {
  return Math.round(50 * level * (level + 1));
}
export function levelForXp(xp: number): number {
  let lvl = 1;
  while (xpForLevel(lvl + 1) <= xp) lvl++;
  return lvl;
}
export function tierFor(level: number): string {
  return LEVEL_TIERS.reduce(
    (acc, t) => (level >= t.min ? t.title : acc),
    "Explorer",
  );
}

export type ProgressOverview = {
  xp: {
    total: number;
    level: number;
    tier: string;
    current_level_xp: number;
    next_level_xp: number;
    progress_pct: number;
  };
  streak: { current: number; longest: number; last_active: string | null };
  subjects: { subject: string; mastery: number; level: number }[];
  readiness: number | null;
  consistency: number | null;
  achievements: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    icon: string | null;
    xp_reward: number | null;
    completed_at: string | null;
    progress: number | null;
    target_value: number | null;
  }[];
  badges: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    icon: string | null;
    tier: string | null;
    earned_at: string | null;
  }[];
  heatmap: { date: string; count: number }[];
  weekly_challenges: { id: string; label: string; target: number; done: number }[];
};

export const getProgressOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProgressOverview> => {
    const { supabase, userId } = context as Ctx;

    const [xpRow, streakRow, stats, achAll, achUser, badgesAll, badgesUser, events] =
      await Promise.all([
        supabase.from("user_xp").select("total_xp, level").eq("user_id", userId).maybeSingle(),
        supabase
          .from("user_streaks")
          .select("current_streak, longest_streak, last_active_date")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("learner_stats")
          .select("subject_mastery, exam_readiness, study_consistency")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase
          .from("achievements")
          .select("id, slug, name, description, icon, xp_reward, target_value"),
        supabase
          .from("user_achievements")
          .select("achievement_id, progress, completed_at")
          .eq("user_id", userId),
        supabase.from("badges").select("id, slug, name, description, icon, tier"),
        supabase
          .from("user_badges")
          .select("badge_id, earned_at")
          .eq("user_id", userId),
        supabase
          .from("learning_events")
          .select("occurred_at")
          .eq("user_id", userId)
          .gte(
            "occurred_at",
            new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString(),
          )
          .limit(5000),
      ]);

    // XP + level
    const total = xpRow.data?.total_xp ?? 0;
    const level = xpRow.data?.level ?? levelForXp(total);
    const currentLevelXp = xpForLevel(level);
    const nextLevelXp = xpForLevel(level + 1);
    const progressPct =
      nextLevelXp > currentLevelXp
        ? Math.round(((total - currentLevelXp) / (nextLevelXp - currentLevelXp)) * 100)
        : 0;

    // Subject mastery → subject levels
    const masteryMap =
      (stats.data?.subject_mastery as Record<string, number> | null) ?? {};
    const subjects = Object.entries(masteryMap)
      .map(([subject, mastery]) => ({
        subject,
        mastery: Math.round(Number(mastery) * 100) / 100,
        level: Math.max(1, Math.round(Number(mastery) * 20)), // 0-1 → up to L20
      }))
      .sort((a, b) => b.mastery - a.mastery);

    // Achievements
    const achProgress = new Map(
      (achUser.data ?? []).map((r: { achievement_id: string; progress: number | null; completed_at: string | null }) => [
        r.achievement_id,
        { progress: r.progress, completed_at: r.completed_at },
      ]),
    );
    const achievements = (achAll.data ?? []).map((a: {
      id: string; slug: string; name: string; description: string | null;
      icon: string | null; xp_reward: number | null; target_value: number | null;
    }) => {
      const u = achProgress.get(a.id) ?? { progress: 0, completed_at: null };
      return { ...a, progress: u.progress ?? 0, completed_at: u.completed_at };
    });

    // Badges
    const badgeMap = new Map(
      (badgesUser.data ?? []).map((r: { badge_id: string; earned_at: string }) => [
        r.badge_id,
        r.earned_at,
      ]),
    );
    const badges = (badgesAll.data ?? []).map((b: {
      id: string; slug: string; name: string; description: string | null;
      icon: string | null; tier: string | null;
    }) => ({
      ...b,
      earned_at: badgeMap.get(b.id) ?? null,
    }));

    // Heatmap — group events by day (last 120 days)
    const dayCounts = new Map<string, number>();
    for (const e of (events.data ?? []) as { occurred_at: string }[]) {
      const key = new Date(e.occurred_at).toISOString().slice(0, 10);
      dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
    }
    const heatmap: { date: string; count: number }[] = [];
    for (let i = 119; i >= 0; i--) {
      const d = new Date();
      d.setUTCHours(0, 0, 0, 0);
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      heatmap.push({ date: key, count: dayCounts.get(key) ?? 0 });
    }

    // Weekly challenges — derive from last 7 days of activity.
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const weekEvents = ((events.data ?? []) as { occurred_at: string }[]).filter(
      (e) => new Date(e.occurred_at).getTime() >= weekAgo,
    );
    const activeDays = new Set(
      weekEvents.map((e) => new Date(e.occurred_at).toISOString().slice(0, 10)),
    );
    const weekly_challenges = [
      { id: "study_5", label: "Study 5 days", target: 5, done: activeDays.size },
      { id: "events_25", label: "Log 25 learning events", target: 25, done: weekEvents.length },
    ];

    return {
      xp: {
        total,
        level,
        tier: tierFor(level),
        current_level_xp: currentLevelXp,
        next_level_xp: nextLevelXp,
        progress_pct: Math.max(0, Math.min(100, progressPct)),
      },
      streak: {
        current: streakRow.data?.current_streak ?? 0,
        longest: streakRow.data?.longest_streak ?? 0,
        last_active: streakRow.data?.last_active_date ?? null,
      },
      subjects,
      readiness:
        stats.data?.exam_readiness != null
          ? Math.round(Number(stats.data.exam_readiness))
          : null,
      consistency:
        stats.data?.study_consistency != null
          ? Math.round(Number(stats.data.study_consistency))
          : null,
      achievements,
      badges,
      heatmap,
      weekly_challenges,
    };
  });
