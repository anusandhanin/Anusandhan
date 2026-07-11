/**
 * Season engine (P23.1).
 *
 * Resolves the currently-active seasonal campaign from
 * `referral_campaigns` config alone — no hardcoded seasons. Returns a
 * self-describing shape usable by banners, countdowns, leaderboards,
 * and the reward engine.
 */

import { activeCampaign, seasonKey } from "./campaign-engine";
import type { Campaign } from "./types";

export interface ResolvedSeason {
  campaign: Campaign | null;
  seasonKey: string;
  isSeasonal: boolean;
  endsAt: string | null;
  daysRemaining: number | null;
  rewardMultiplier: number;
  badgeSlug: string | null;
  themeTokens: Record<string, string> | null;
}

interface SeasonalCampaign extends Campaign {
  season_key?: string | null;
  reward_multiplier?: number | null;
  badge_slug?: string | null;
  theme_tokens?: Record<string, string> | null;
}

export function resolveActiveSeason(
  campaigns: Campaign[],
  now: Date = new Date(),
): ResolvedSeason {
  const picked = activeCampaign(campaigns, now) as SeasonalCampaign | null;
  const fallbackKey = seasonKey(now);

  if (!picked) {
    return {
      campaign: null,
      seasonKey: fallbackKey,
      isSeasonal: false,
      endsAt: null,
      daysRemaining: null,
      rewardMultiplier: 1,
      badgeSlug: null,
      themeTokens: null,
    };
  }

  const endsAt = picked.ends_at ?? null;
  const daysRemaining = endsAt
    ? Math.max(0, Math.ceil((new Date(endsAt).getTime() - now.getTime()) / 86_400_000))
    : null;

  const multiplier = Number(picked.reward_multiplier ?? 1) || 1;

  return {
    campaign: picked,
    seasonKey: picked.season_key ?? fallbackKey,
    isSeasonal: picked.key !== "default",
    endsAt,
    daysRemaining,
    rewardMultiplier: multiplier,
    badgeSlug: picked.badge_slug ?? null,
    themeTokens: picked.theme_tokens ?? null,
  };
}

/** Apply the season's multiplier to a reward integer (days/credits). */
export function applyMultiplier(value: number, multiplier: number): number {
  if (!Number.isFinite(multiplier) || multiplier <= 0) return value;
  return Math.round(value * multiplier);
}
