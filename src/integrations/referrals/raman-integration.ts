/**
 * Raman integration bridge (P23.1 Priority 5).
 *
 * Wires the pure `raman-adapter` insights into the existing Raman ecosystem:
 * - persists insights into `raman_user_memory` with a stable dedupe token
 *   so the same coaching line never appears twice;
 * - builds notification payloads for the same signals (routed through
 *   `growth-notifications`);
 * - produces analytics events per insight for `emitGrowthEvent`.
 *
 * Pure helpers only. Side effects (Supabase writes, `notify()`, analytics
 * emission) belong to the calling server function so this stays testable
 * and portable across contexts.
 */

import {
  buildRamanReferralInsights,
  type RamanReferralInput,
  type RamanReferralInsight,
} from "./raman-adapter";
import {
  GROWTH_EVENTS,
  type GrowthEventName,
} from "@/integrations/analytics/growth-events";
import type {
  GrowthNotificationInput,
  GrowthNotificationKind,
} from "./growth-notifications";

/** Deterministic tag prepended to memory content so we can locate and
 *  dedupe rows without a dedicated column. */
export const MEMORY_TAG = "[growth]";

export interface MemoryEntryDraft {
  category: "growth";
  content: string;
  /** Stable token; matched against existing `raman_user_memory.content`
   *  substrings to prevent duplicates. */
  dedupeToken: string;
}

export function memoryContentFor(insight: RamanReferralInsight): MemoryEntryDraft {
  const token = tokenFor(insight);
  const content = `${MEMORY_TAG} ${token} — ${insight.message}`;
  return { category: "growth", content, dedupeToken: token };
}

function tokenFor(insight: RamanReferralInsight): string {
  const meta = insight.meta ?? {};
  const parts = Object.keys(meta)
    .sort()
    .map((k) => `${k}=${meta[k]}`)
    .join(",");
  return parts ? `${insight.kind}:${parts}` : insight.kind;
}

/** Filter insights that already have a memory row (matched by dedupe
 *  token substring). `existingContents` is the raw list of
 *  `raman_user_memory.content` strings for the user. */
export function filterNewInsights(
  insights: RamanReferralInsight[],
  existingContents: string[],
): RamanReferralInsight[] {
  const existing = new Set(
    existingContents
      .filter((c) => c.startsWith(MEMORY_TAG))
      .map((c) => c.slice(MEMORY_TAG.length).trim().split(" — ")[0]),
  );
  return insights.filter((i) => !existing.has(tokenFor(i)));
}

const NOTIFICATION_KIND_BY_INSIGHT: Partial<
  Record<RamanReferralInsight["kind"], GrowthNotificationKind>
> = {
  next_level: "ambassador_promoted",
  level_up: "ambassador_promoted",
  friend_onboarded: "friend_joined",
  premium_unlocked: "premium_awarded",
  community_climb: "leaderboard_movement",
  achievement: "achievement_unlocked",
};

const ANALYTICS_EVENT_BY_INSIGHT: Partial<
  Record<RamanReferralInsight["kind"], GrowthEventName>
> = {
  next_level: GROWTH_EVENTS.RAMAN_COACHING_VIEWED,
  level_up: GROWTH_EVENTS.RAMAN_COACHING_VIEWED,
  friend_onboarded: GROWTH_EVENTS.QUALIFIED_REFERRAL,
  premium_unlocked: GROWTH_EVENTS.REWARD_GRANTED,
  community_climb: GROWTH_EVENTS.LEADERBOARD_VIEWED,
  achievement: GROWTH_EVENTS.REWARD_GRANTED,
};

export function notificationsFromInsights(
  userId: string,
  insights: RamanReferralInsight[],
): GrowthNotificationInput[] {
  const out: GrowthNotificationInput[] = [];
  for (const i of insights) {
    const kind = NOTIFICATION_KIND_BY_INSIGHT[i.kind];
    if (!kind) continue;
    out.push({
      kind,
      userId,
      entityId: tokenFor(i),
      title: titleFor(i),
      body: i.message,
      url: i.cta?.to,
      data: { insightKind: i.kind, ...i.meta },
    });
  }
  return out;
}

export function analyticsEventsFromInsights(
  insights: RamanReferralInsight[],
): Array<{ name: GrowthEventName; properties: Record<string, unknown> }> {
  const out: Array<{ name: GrowthEventName; properties: Record<string, unknown> }> = [];
  for (const i of insights) {
    const name = ANALYTICS_EVENT_BY_INSIGHT[i.kind];
    if (!name) continue;
    out.push({
      name,
      properties: { insightKind: i.kind, message: i.message, ...i.meta },
    });
  }
  return out;
}

function titleFor(insight: RamanReferralInsight): string {
  switch (insight.kind) {
    case "next_level":
      return "You're close to a new Ambassador level";
    case "level_up":
      return "New Ambassador level unlocked";
    case "friend_onboarded":
      return "A friend just joined";
    case "premium_unlocked":
      return "Premium unlocked through referrals";
    case "community_climb":
      return "Your community is climbing";
    case "achievement":
      return "New achievement earned";
  }
}

/** Convenience: build insights + memory drafts + notifications + analytics
 *  in a single deterministic pass so callers only orchestrate side effects. */
export function planRamanReferralUpdate(
  userId: string,
  input: RamanReferralInput,
  existingMemoryContents: string[] = [],
) {
  const raw = buildRamanReferralInsights(input);
  const fresh = filterNewInsights(raw, existingMemoryContents);
  return {
    insights: fresh,
    memoryDrafts: fresh.map(memoryContentFor),
    notifications: notificationsFromInsights(userId, fresh),
    analytics: analyticsEventsFromInsights(fresh),
  };
}
