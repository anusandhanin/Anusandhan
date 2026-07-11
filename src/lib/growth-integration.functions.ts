/**
 * Growth integration server functions (P23.1 Priority 5 + 6).
 *
 * Composes the pure Raman & notification planners with real Supabase
 * writes: reads a user's referral progress, plans fresh insights against
 * `raman_user_memory` (dedup), persists the new memory rows, fans out
 * `notify()` calls through the notification center, and emits growth
 * analytics events.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  levelFor,
  progressToNext,
  nextLevel,
  sortLevels,
  type AmbassadorLevel,
} from "@/integrations/referrals";
import {
  planRamanReferralUpdate,
} from "@/integrations/referrals/raman-integration";
import { toNotifyInput, dedupeGrowthInputs } from "@/integrations/referrals/growth-notifications";
import { notify } from "@/integrations/notifications/center";
import { emitGrowthEvent } from "@/integrations/analytics/growth-events";

export interface SyncGrowthResult {
  createdMemories: number;
  notificationsSent: number;
  analyticsEmitted: number;
  skipped: number;
}

export const syncGrowthInsights = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SyncGrowthResult> => {
    const { supabase, userId } = context;

    const [progressRes, levelsRes, memoryRes] = await Promise.all([
      supabase
        .from("referral_progress")
        .select("qualified, rewarded, premium_days_earned")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("student_ambassador_levels")
        .select("*")
        .order("sort_order", { ascending: true }),
      supabase
        .from("raman_user_memory")
        .select("content")
        .eq("user_id", userId),
    ]);

    const qualified = Number(progressRes.data?.qualified ?? 0);
    const premiumDays = Number(progressRes.data?.premium_days_earned ?? 0);
    const levels = sortLevels((levelsRes.data ?? []) as AmbassadorLevel[]);
    const currentLevel = levels.length ? levelFor(qualified, levels) : null;
    const next = levels.length ? nextLevel(qualified, levels) : null;
    const progress = levels.length ? progressToNext(qualified, levels) : null;

    const existingContents = ((memoryRes.data ?? []) as Array<{ content: string }>).map(
      (r) => r.content,
    );

    const plan = planRamanReferralUpdate(
      userId,
      {
        qualified,
        currentLevel: currentLevel?.key ?? null,
        nextLevelKey: next?.key ?? null,
        nextLevelName: next?.name ?? null,
        nextLevelThreshold: progress?.next?.min_referrals ?? null,
        premiumUnlocked: premiumDays > 0,
      },
      existingContents,
    );

    let createdMemories = 0;
    if (plan.memoryDrafts.length) {
      const rows = plan.memoryDrafts.map((d) => ({
        user_id: userId,
        category: d.category,
        content: d.content,
        pinned: false,
      }));
      const ins = await supabase.from("raman_user_memory").insert(rows).select("id");
      createdMemories = ins.data?.length ?? 0;
    }

    const notifications = dedupeGrowthInputs(plan.notifications);
    let notificationsSent = 0;
    for (const n of notifications) {
      try {
        await notify(toNotifyInput(n));
        notificationsSent += 1;
      } catch {
        // notification-center failures are non-fatal for growth sync
      }
    }

    for (const ev of plan.analytics) {
      emitGrowthEvent(ev.name, ev.properties, userId);
    }

    return {
      createdMemories,
      notificationsSent,
      analyticsEmitted: plan.analytics.length,
      skipped: 0,
    };
  });
