// Unified reward engine — shareable across Daily Challenge, Missions,
// Mock, Quiz, Flashcards, Revision, Practice Sessions.

import type { ChallengeReward, ChallengeDifficulty } from "@/lib/schema/daily-challenge";

export interface RewardInputs {
  difficulty: ChallengeDifficulty;
  accuracy_pct: number;      // 0..100
  perfect: boolean;
  avg_response_time_ms: number;
  target_response_time_ms?: number;
  combo?: number;            // consecutive correct
  streak_days?: number;
  is_daily?: boolean;
  base_xp?: number;
}

const DIFFICULTY_MULT: Record<ChallengeDifficulty, number> = {
  easy: 1, easy_plus: 1.25, medium: 1.5, hard: 2, boss: 3,
};

export function calculateReward(i: RewardInputs): ChallengeReward {
  const base = i.base_xp ?? 50;
  const xp = Math.round(base * DIFFICULTY_MULT[i.difficulty] * (i.accuracy_pct / 100));
  const coins = Math.round(xp / 5);
  const perfect_bonus = i.perfect ? Math.round(xp * 0.5) : 0;
  const combo_bonus = i.combo && i.combo >= 3 ? i.combo * 5 : 0;
  const target = i.target_response_time_ms ?? 45_000;
  const speed_bonus =
    i.avg_response_time_ms && i.avg_response_time_ms < target
      ? Math.round((1 - i.avg_response_time_ms / target) * 25)
      : 0;
  const streak_bonus = i.streak_days ? Math.min(i.streak_days, 30) * 2 : 0;
  const daily_bonus = i.is_daily ? 20 : 0;
  const badges: string[] = [];
  if (i.perfect) badges.push("perfect_score");
  if ((i.streak_days ?? 0) >= 7) badges.push("week_streak");
  if (i.difficulty === "boss" && i.accuracy_pct >= 80) badges.push("boss_slayer");

  const total_xp =
    xp + perfect_bonus + combo_bonus + speed_bonus + streak_bonus + daily_bonus;

  return {
    xp, coins, badges,
    combo_bonus, perfect_bonus, speed_bonus, streak_bonus, daily_bonus,
    total_xp,
  };
}
