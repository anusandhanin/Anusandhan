/**
 * Campaign engine (P23).
 * Picks the active campaign given time windows and an active flag.
 */

import type { Campaign } from "./types";

export function activeCampaign(
  campaigns: Campaign[],
  now: Date = new Date(),
): Campaign | null {
  const t = now.getTime();
  const eligible = campaigns.filter((c) => {
    if (!c.active) return false;
    if (c.starts_at && new Date(c.starts_at).getTime() > t) return false;
    if (c.ends_at && new Date(c.ends_at).getTime() < t) return false;
    return true;
  });
  // Prefer scoped (non-default) campaigns when overlapping.
  return (
    eligible.find((c) => c.key !== "default") ??
    eligible.find((c) => c.key === "default") ??
    null
  );
}

/** Season key for a date, used by leaderboard snapshots. */
export function seasonKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const q = Math.floor(date.getUTCMonth() / 3) + 1;
  return `${y}-Q${q}`;
}
