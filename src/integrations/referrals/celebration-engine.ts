/**
 * Celebration engine (P23.1).
 *
 * Determines which celebration kinds should fire based on state
 * transitions. Pure functions — no side effects.
 */

export type CelebrationKind =
  | "first_referral"
  | "five_referrals"
  | "ten_referrals"
  | "level_up"
  | "leaderboard_rank"
  | "reward_unlocked"
  | "certificate"
  | "premium_earned"
  | "season_complete";

export interface CelebrationPayload {
  kind: CelebrationKind;
  title: string;
  message: string;
  meta?: Record<string, string | number>;
}

export function detectCelebrations(input: {
  prevQualified: number;
  nextQualified: number;
  prevLevel: string | null;
  nextLevel: string | null;
  newRewardType?: string;
  newRank?: number;
  seasonCompletedKey?: string;
}): CelebrationPayload[] {
  const out: CelebrationPayload[] = [];
  const { prevQualified, nextQualified, prevLevel, nextLevel } = input;

  if (prevQualified === 0 && nextQualified >= 1) {
    out.push({
      kind: "first_referral",
      title: "Your first qualified referral",
      message: "A friend just started learning with Anusandhan because of you.",
    });
  }
  if (prevQualified < 5 && nextQualified >= 5) {
    out.push({
      kind: "five_referrals",
      title: "Five qualified referrals",
      message: "You're building real momentum. Keep going.",
    });
  }
  if (prevQualified < 10 && nextQualified >= 10) {
    out.push({
      kind: "ten_referrals",
      title: "Ten qualified referrals",
      message: "You've helped ten students take their next step.",
    });
  }
  if (nextLevel && nextLevel !== prevLevel) {
    out.push({
      kind: "level_up",
      title: "New Ambassador level",
      message: `You reached ${nextLevel.replace(/_/g, " ")}.`,
      meta: { level: nextLevel },
    });
  }
  if (input.newRewardType) {
    out.push({
      kind: input.newRewardType === "premium_days" ? "premium_earned" : "reward_unlocked",
      title:
        input.newRewardType === "premium_days"
          ? "Premium days unlocked"
          : "New reward unlocked",
      message: "Check your rewards to see the details.",
      meta: { reward: input.newRewardType },
    });
  }
  if (typeof input.newRank === "number" && input.newRank <= 100) {
    out.push({
      kind: "leaderboard_rank",
      title: `You're ranked #${input.newRank}`,
      message: "Fresh ranking on the community leaderboard.",
      meta: { rank: input.newRank },
    });
  }
  if (input.seasonCompletedKey) {
    out.push({
      kind: "season_complete",
      title: "Season complete",
      message: "Your season results are ready to review.",
      meta: { season: input.seasonCompletedKey },
    });
  }
  return out;
}

/**
 * De-duplicate by kind within a day (keeps first).
 */
export function dedupeByDay(
  events: Array<{ kind: string; created_at: string }>,
): typeof events {
  const seen = new Set<string>();
  return events.filter((e) => {
    const day = e.created_at.slice(0, 10);
    const key = `${e.kind}:${day}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
