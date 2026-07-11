/**
 * Qualification engine (P23).
 *
 * A referral is only counted after the referee shows genuine engagement.
 * Every rule is campaign-driven so admins can tune thresholds without a
 * code change. Nothing here reads from the DB.
 */

import type {
  CampaignRules,
  QualificationResult,
  RefereeActivity,
} from "./types";

/**
 * Baseline rules. These mirror the default campaign row seeded in the
 * migration but are safe to reuse when a campaign omits a field.
 */
export const DEFAULT_RULES: Required<CampaignRules> = {
  require_email_verified: true,
  require_onboarding: true,
  require_exam_selected: true,
  min_study_minutes: 60,
  min_quiz_attempts: 3,
  require_premium: false,
};

export function mergeRules(rules?: CampaignRules | null): Required<CampaignRules> {
  return { ...DEFAULT_RULES, ...(rules ?? {}) };
}

export function evaluateQualification(
  activity: RefereeActivity,
  rules?: CampaignRules | null,
): QualificationResult {
  const r = mergeRules(rules);
  const reasons: string[] = [];
  const missing: string[] = [];

  if (r.require_email_verified) {
    activity.emailVerified ? reasons.push("email_verified") : missing.push("email_verified");
  }
  if (r.require_onboarding) {
    activity.onboardingComplete ? reasons.push("onboarding_complete") : missing.push("onboarding_complete");
  }
  if (r.require_exam_selected) {
    activity.examSelected ? reasons.push("exam_selected") : missing.push("exam_selected");
  }
  if (activity.studyMinutes >= r.min_study_minutes) {
    reasons.push(`study_minutes>=${r.min_study_minutes}`);
  } else {
    missing.push(`study_minutes>=${r.min_study_minutes}`);
  }
  if (activity.quizAttempts >= r.min_quiz_attempts) {
    reasons.push(`quiz_attempts>=${r.min_quiz_attempts}`);
  } else {
    missing.push(`quiz_attempts>=${r.min_quiz_attempts}`);
  }
  if (r.require_premium) {
    activity.isPremium ? reasons.push("premium_active") : missing.push("premium_active");
  }

  return { qualified: missing.length === 0, reasons, missing };
}
