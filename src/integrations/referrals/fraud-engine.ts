/**
 * Fraud engine (P23).
 *
 * Extends the beta fraud scorer with referral-specific hard rules:
 * self-referral, loops, code reuse, and duplicate reward claims.
 * Every decision carries explainable reasons for the admin queue.
 */

import { scoreReferralFraud } from "@/integrations/beta/referrals";
import type { FraudDecision, FraudSignalDetail } from "./types";

export const REVIEW_THRESHOLD = 0.6;
export const HARD_BLOCK_THRESHOLD = 0.9;

export function evaluateReferralFraud(signals: FraudSignalDetail): FraudDecision {
  const reasons: string[] = [];
  let hardScore = 0;

  if (signals.self_referral) {
    reasons.push("self_referral");
    hardScore = Math.max(hardScore, 1);
  }
  if (signals.loop_detected) {
    reasons.push("loop_detected");
    hardScore = Math.max(hardScore, 0.95);
  }
  if (signals.code_reuse) {
    reasons.push("code_reuse");
    hardScore = Math.max(hardScore, 0.9);
  }
  if (signals.duplicate_claim) {
    reasons.push("duplicate_reward_claim");
    hardScore = Math.max(hardScore, 0.9);
  }

  const soft = scoreReferralFraud({
    sameIpHash: signals.same_ip_hash,
    sameDeviceHash: signals.same_device_hash,
    velocityLastHour: signals.velocity_last_hour,
    disposableEmail: signals.disposable_email,
    emailMatchesReferrer: signals.email_matches_referrer,
  });

  if (signals.same_ip_hash) reasons.push("same_ip");
  if (signals.same_device_hash) reasons.push("same_device");
  if (signals.disposable_email) reasons.push("disposable_email");
  if (signals.email_matches_referrer) reasons.push("email_matches_referrer");
  if ((signals.velocity_last_hour ?? 0) >= 5) reasons.push("velocity_high");

  const score = Math.min(1, Number(Math.max(hardScore, soft).toFixed(3)));
  return {
    score,
    needs_review: score >= REVIEW_THRESHOLD,
    reasons,
    signals,
  };
}

export function isHardBlocked(decision: FraudDecision): boolean {
  return decision.score >= HARD_BLOCK_THRESHOLD;
}
