/**
 * Referral & Ambassador platform — shared types (P23).
 * Provider-agnostic. Consumed by services, server functions, and UI.
 */

export type InviteStatus =
  | "sent"
  | "clicked"
  | "signed_up"
  | "qualified"
  | "rewarded"
  | "rejected"
  | "under_review";

export type RewardType =
  | "premium_days"
  | "ai_credits"
  | "badge"
  | "theme"
  | "avatar_cosmetic"
  | "certificate"
  | "early_access"
  | "achievement";

export interface RewardValue {
  days?: number;
  credits?: number;
  badge?: string;
  theme?: string;
  cosmetic?: string;
  template?: string;
  tier?: string;
}

export interface Reward {
  type: RewardType;
  value: RewardValue;
  reason?: string;
}

export interface CampaignRules {
  require_email_verified?: boolean;
  require_onboarding?: boolean;
  require_exam_selected?: boolean;
  min_study_minutes?: number;
  min_quiz_attempts?: number;
  require_premium?: boolean;
}

export interface CampaignRewards {
  per_signup?: RewardValue;
  per_qualified?: RewardValue;
  per_premium?: RewardValue;
}

export interface Campaign {
  key: string;
  name: string;
  active: boolean;
  rules: CampaignRules;
  rewards: CampaignRewards;
  starts_at?: string | null;
  ends_at?: string | null;
}

export interface AmbassadorLevel {
  key: string;
  name: string;
  min_referrals: number;
  color?: string | null;
  icon?: string | null;
  perks: string[];
  unlockables: string[];
  certificate_eligible: boolean;
  early_access: boolean;
  sort_order: number;
}

export interface RefereeActivity {
  emailVerified: boolean;
  onboardingComplete: boolean;
  examSelected: boolean;
  studyMinutes: number;
  quizAttempts: number;
  isPremium: boolean;
}

export interface QualificationResult {
  qualified: boolean;
  reasons: string[];
  missing: string[];
}

export type LeaderboardScope =
  | "global"
  | "state"
  | "city"
  | "college"
  | "school"
  | "friends";

export type LeaderboardPeriod =
  | "weekly"
  | "monthly"
  | "all_time"
  | "current_season"
  | "previous_season";

export interface LeaderboardRow {
  user_id: string;
  name: string | null;
  avatar_url: string | null;
  level: string;
  qualified_referrals: number;
  rank: number;
}

export interface FraudSignalDetail {
  self_referral?: boolean;
  loop_detected?: boolean;
  code_reuse?: boolean;
  duplicate_claim?: boolean;
  same_ip_hash?: boolean;
  same_device_hash?: boolean;
  velocity_last_hour?: number;
  disposable_email?: boolean;
  email_matches_referrer?: boolean;
}

export interface FraudDecision {
  score: number;
  needs_review: boolean;
  reasons: string[];
  signals: FraudSignalDetail;
}
