/**
 * Raman adapter (P23.1).
 *
 * Translates referral state transitions into short, coaching-style insight
 * strings that can be persisted to `raman_user_memory` or surfaced as
 * `nova_recommendations`. Pure — no side effects — so it stays testable
 * and portable across contexts.
 */

export type RamanReferralInsight = {
  kind:
    | "next_level"
    | "level_up"
    | "friend_onboarded"
    | "premium_unlocked"
    | "community_climb"
    | "achievement";
  message: string;
  cta?: { label: string; to: string };
  meta?: Record<string, string | number>;
};

export interface RamanReferralInput {
  qualified: number;
  currentLevel: string | null;
  nextLevelKey?: string | null;
  nextLevelName?: string | null;
  nextLevelThreshold?: number | null;
  friendJustOnboarded?: { name?: string | null } | null;
  premiumUnlocked?: boolean;
  communityRankDelta?: number | null;
  newAchievement?: string | null;
}

export function buildRamanReferralInsights(
  input: RamanReferralInput,
): RamanReferralInsight[] {
  const out: RamanReferralInsight[] = [];

  if (
    input.nextLevelThreshold &&
    input.nextLevelName &&
    input.qualified < input.nextLevelThreshold
  ) {
    const remaining = input.nextLevelThreshold - input.qualified;
    if (remaining <= 3) {
      out.push({
        kind: "next_level",
        message:
          remaining === 1
            ? `You are one referral away from ${input.nextLevelName}.`
            : `You are ${remaining} referrals away from ${input.nextLevelName}.`,
        cta: { label: "Invite friends", to: "/referrals" },
        meta: { remaining, next_level: input.nextLevelKey ?? "" },
      });
    }
  }

  if (input.friendJustOnboarded) {
    const name = input.friendJustOnboarded.name?.trim();
    out.push({
      kind: "friend_onboarded",
      message: name
        ? `${name} just completed onboarding on Anusandhan.`
        : "Your friend completed onboarding on Anusandhan.",
      cta: { label: "See your referrals", to: "/referrals" },
    });
  }

  if (input.premiumUnlocked) {
    out.push({
      kind: "premium_unlocked",
      message: "You unlocked Premium days through referrals.",
      cta: { label: "View rewards", to: "/referrals" },
    });
  }

  if (input.communityRankDelta && input.communityRankDelta > 0) {
    out.push({
      kind: "community_climb",
      message: `Your community climbed ${input.communityRankDelta} rank${input.communityRankDelta === 1 ? "" : "s"}.`,
      cta: { label: "Open leaderboards", to: "/community/leaderboards" },
      meta: { delta: input.communityRankDelta },
    });
  }

  if (input.newAchievement) {
    out.push({
      kind: "achievement",
      message: `You've earned another achievement: ${input.newAchievement}.`,
      cta: { label: "View achievements", to: "/achievements" },
    });
  }

  return out;
}
