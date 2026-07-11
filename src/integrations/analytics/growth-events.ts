/**
 * Growth analytics events (P23.1).
 *
 * Provider-agnostic event constants + a thin `emitGrowthEvent` helper
 * that fans out to any registered `AnalyticsProvider`. The default
 * behaviour is a no-op console trace, so this is safe to call from any
 * client surface without requiring a backend hookup.
 */

import type { AnalyticsProvider } from "@/integrations/analytics";

export const GROWTH_EVENTS = {
  LANDING_VIEWED: "growth.landing.viewed",
  LANDING_CONVERTED: "growth.landing.converted",
  REFERRAL_SHARED: "growth.referral.shared",
  SHARE_CHANNEL_OPENED: "growth.share.channel_opened",
  SIGNUP_STARTED: "growth.signup.started",
  SIGNUP_COMPLETED: "growth.signup.completed",
  QUALIFIED_REFERRAL: "growth.referral.qualified",
  REWARD_GRANTED: "growth.reward.granted",
  REWARD_REDEEMED: "growth.reward.redeemed",
  COMMUNITY_JOINED: "growth.community.joined",
  COMMUNITY_VIEWED: "growth.community.viewed",
  INSTITUTION_VIEWED: "growth.institution.viewed",
  SEASON_JOINED: "growth.season.joined",
  SEASON_COMPLETED: "growth.season.completed",
  RAMAN_COACHING_VIEWED: "growth.raman.coaching_viewed",
  LEADERBOARD_VIEWED: "growth.leaderboard.viewed",
  CELEBRATION_VIEWED: "growth.celebration.viewed",
  CELEBRATION_DISMISSED: "growth.celebration.dismissed",
} as const;

export type GrowthEventName = (typeof GROWTH_EVENTS)[keyof typeof GROWTH_EVENTS];

const providers: AnalyticsProvider[] = [];

export function registerAnalyticsProvider(provider: AnalyticsProvider): () => void {
  providers.push(provider);
  return () => {
    const idx = providers.indexOf(provider);
    if (idx >= 0) providers.splice(idx, 1);
  };
}

export function getRegisteredProviders(): readonly AnalyticsProvider[] {
  return providers;
}

export function emitGrowthEvent(
  name: GrowthEventName,
  properties: Record<string, unknown> = {},
  userId?: string,
): void {
  if (providers.length === 0) {
    if (typeof console !== "undefined" && typeof console.debug === "function") {
      console.debug("[growth]", name, properties);
    }
    return;
  }
  for (const p of providers) {
    try {
      p.track({ name, userId, properties });
    } catch (err) {
      if (typeof console !== "undefined") console.warn("[growth] provider failed", p.id, err);
    }
  }
}
