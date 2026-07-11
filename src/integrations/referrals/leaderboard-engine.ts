/**
 * Leaderboard engine (P23).
 * Pure ranking utilities over precomputed rows.
 */

import type { LeaderboardRow } from "./types";

export function rankRows(rows: LeaderboardRow[]): LeaderboardRow[] {
  const sorted = [...rows].sort((a, b) => b.qualified_referrals - a.qualified_referrals);
  let rank = 0;
  let lastCount = -1;
  return sorted.map((r, i) => {
    if (r.qualified_referrals !== lastCount) {
      rank = i + 1;
      lastCount = r.qualified_referrals;
    }
    return { ...r, rank };
  });
}

export function paginate<T>(rows: T[], limit: number, offset = 0): T[] {
  return rows.slice(offset, offset + limit);
}

export function findPosition(rows: LeaderboardRow[], userId: string): LeaderboardRow | null {
  return rows.find((r) => r.user_id === userId) ?? null;
}
