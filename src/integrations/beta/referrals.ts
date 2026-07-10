/**
 * Referral engine (P22.1).
 *
 * Deterministic code generation and abuse-scoring heuristics. Persistence
 * happens in the server function. Fraud scoring is intentionally
 * conservative — surface signals for review, never auto-punish silently.
 */

import { generateInviteCode } from "./invites";
import type { ReferralReward } from "./types";

export function generateReferralCode(): string {
  return generateInviteCode(8);
}

export interface FraudSignals {
  /** Same IP hash used by referrer and referee. */
  sameIpHash?: boolean;
  /** Same device fingerprint hash. */
  sameDeviceHash?: boolean;
  /** Number of referrals from the same referrer within a short window. */
  velocityLastHour?: number;
  /** Referee email domain matches a disposable-mail domain. */
  disposableEmail?: boolean;
  /** Referee email address matches referrer's. */
  emailMatchesReferrer?: boolean;
}

/**
 * Returns a score in [0, 1] where higher means more likely fraud.
 * Callers decide the threshold (default: > 0.6 triggers manual review).
 */
export function scoreReferralFraud(signals: FraudSignals): number {
  let score = 0;
  if (signals.sameIpHash) score += 0.3;
  if (signals.sameDeviceHash) score += 0.35;
  if (signals.emailMatchesReferrer) score += 0.6;
  if (signals.disposableEmail) score += 0.15;
  const v = signals.velocityLastHour ?? 0;
  if (v >= 5) score += 0.2;
  if (v >= 15) score += 0.2;
  return Math.min(1, Number(score.toFixed(3)));
}

export function needsReview(score: number): boolean {
  return score >= 0.6;
}

/** Default reward tiers. Consumers may override per-campaign. */
export function defaultReward(kind: "signup" | "conversion" | "premium"): ReferralReward {
  switch (kind) {
    case "signup":
      return { credits: 25, badge: "referrer" };
    case "conversion":
      return { credits: 100, premiumDays: 7, badge: "growth-champion" };
    case "premium":
      return { credits: 250, premiumDays: 30, aiTokens: 50_000 };
  }
}
