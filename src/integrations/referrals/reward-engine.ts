/**
 * Reward engine (P23).
 *
 * Resolves the reward list for a given lifecycle event given the active
 * campaign and the referrer's ambassador level. Rewards are strictly
 * educational — no cash payouts, ever.
 */

import type {
  AmbassadorLevel,
  Campaign,
  Reward,
  RewardValue,
} from "./types";

export type LifecycleEvent = "signup" | "qualified" | "premium";

function rewardFromValue(v: RewardValue | undefined, reason: string): Reward[] {
  if (!v) return [];
  const out: Reward[] = [];
  if (v.days) out.push({ type: "premium_days", value: { days: v.days }, reason });
  if (v.credits) out.push({ type: "ai_credits", value: { credits: v.credits }, reason });
  if (v.badge) out.push({ type: "badge", value: { badge: v.badge }, reason });
  if (v.theme) out.push({ type: "theme", value: { theme: v.theme }, reason });
  if (v.cosmetic) out.push({ type: "avatar_cosmetic", value: { cosmetic: v.cosmetic }, reason });
  if (v.template) out.push({ type: "certificate", value: { template: v.template }, reason });
  if (v.tier) out.push({ type: "early_access", value: { tier: v.tier }, reason });
  return out;
}

export function resolveRewards(
  event: LifecycleEvent,
  campaign: Campaign | null,
  level: AmbassadorLevel | null,
): Reward[] {
  const rewards: Reward[] = [];
  if (campaign?.rewards) {
    if (event === "signup") rewards.push(...rewardFromValue(campaign.rewards.per_signup, `campaign:${campaign.key}:signup`));
    if (event === "qualified") rewards.push(...rewardFromValue(campaign.rewards.per_qualified, `campaign:${campaign.key}:qualified`));
    if (event === "premium") rewards.push(...rewardFromValue(campaign.rewards.per_premium, `campaign:${campaign.key}:premium`));
  }
  // Ambassador-level perks are surfaced as first-class rewards on
  // qualification so the recipient sees them alongside campaign rewards.
  if (event === "qualified" && level?.certificate_eligible) {
    rewards.push({ type: "certificate", value: { template: `level-${level.key}` }, reason: `level:${level.key}` });
  }
  if (event === "qualified" && level?.early_access) {
    rewards.push({ type: "early_access", value: { tier: level.key }, reason: `level:${level.key}` });
  }
  return dedupe(rewards);
}

function dedupe(rewards: Reward[]): Reward[] {
  const seen = new Set<string>();
  const out: Reward[] = [];
  for (const r of rewards) {
    const key = `${r.type}:${JSON.stringify(r.value)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

/** Sums Premium days and AI credits across a reward set for progress rollups. */
export function summarizeRewards(rewards: Reward[]): { premiumDays: number; aiCredits: number } {
  let premiumDays = 0;
  let aiCredits = 0;
  for (const r of rewards) {
    if (r.type === "premium_days") premiumDays += r.value.days ?? 0;
    if (r.type === "ai_credits") aiCredits += r.value.credits ?? 0;
  }
  return { premiumDays, aiCredits };
}
