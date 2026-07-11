/**
 * Ambassador level engine (P23).
 * Pure computation over admin-configurable levels.
 */

import type { AmbassadorLevel } from "./types";

export const FALLBACK_LEVEL: AmbassadorLevel = {
  key: "explorer",
  name: "Explorer",
  min_referrals: 0,
  color: "slate",
  icon: "sparkles",
  perks: ["Access to referral program"],
  unlockables: [],
  certificate_eligible: false,
  early_access: false,
  sort_order: 0,
};

export function sortLevels(levels: AmbassadorLevel[]): AmbassadorLevel[] {
  return [...levels].sort((a, b) => a.min_referrals - b.min_referrals);
}

export function levelFor(referralCount: number, levels: AmbassadorLevel[]): AmbassadorLevel {
  const sorted = sortLevels(levels);
  if (sorted.length === 0) return FALLBACK_LEVEL;
  let current = sorted[0];
  for (const l of sorted) {
    if (referralCount >= l.min_referrals) current = l;
    else break;
  }
  return current;
}

export function nextLevel(
  referralCount: number,
  levels: AmbassadorLevel[],
): AmbassadorLevel | null {
  const sorted = sortLevels(levels);
  return sorted.find((l) => l.min_referrals > referralCount) ?? null;
}

export function progressToNext(
  referralCount: number,
  levels: AmbassadorLevel[],
): { current: AmbassadorLevel; next: AmbassadorLevel | null; percent: number; remaining: number } {
  const current = levelFor(referralCount, levels);
  const next = nextLevel(referralCount, levels);
  if (!next) return { current, next: null, percent: 100, remaining: 0 };
  const span = Math.max(1, next.min_referrals - current.min_referrals);
  const done = Math.max(0, referralCount - current.min_referrals);
  const percent = Math.min(100, Math.round((done / span) * 100));
  return { current, next, percent, remaining: next.min_referrals - referralCount };
}
