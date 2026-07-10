/**
 * Beta operations types (P22.1).
 *
 * Provider-agnostic types shared across the beta platform. All engines
 * (segmentation, experiments, referrals, fraud, insights) consume these
 * so callers can integrate without pulling in any DB or UI code.
 */

export type BetaInviteTier =
  | "early_access"
  | "premium"
  | "creator"
  | "institution"
  | "internal"
  | "qa"
  | "admin"
  | "public";

export type WaitlistStatus = "waiting" | "invited" | "joined" | "dropped";

export interface WaitlistEntry {
  id: string;
  name: string;
  email: string;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  institution?: string | null;
  examInterests: string[];
  preferredLanguage?: string | null;
  referralSource?: string | null;
  priority: number;
  status: WaitlistStatus;
  position?: number | null;
  createdAt: string;
}

export interface InviteRecord {
  id: string;
  code: string;
  email?: string | null;
  tier: BetaInviteTier;
  maxUses: number;
  uses: number;
  expiresAt?: string | null;
  campaign?: string | null;
  createdAt: string;
}

export type ReferralStatus = "pending" | "converted" | "rewarded" | "fraud";

export interface ReferralReward {
  premiumDays?: number;
  aiTokens?: number;
  credits?: number;
  badge?: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  refereeId?: string | null;
  code: string;
  status: ReferralStatus;
  reward: ReferralReward;
  fraudScore: number;
  createdAt: string;
  convertedAt?: string | null;
}

/** Segmentation rule tree (AND/OR/nested). */
export type SegmentRule =
  | { op: "and"; rules: SegmentRule[] }
  | { op: "or"; rules: SegmentRule[] }
  | { op: "not"; rule: SegmentRule }
  | { op: "eq"; field: string; value: unknown }
  | { op: "neq"; field: string; value: unknown }
  | { op: "in"; field: string; values: unknown[] }
  | { op: "gt" | "gte" | "lt" | "lte"; field: string; value: number }
  | { op: "contains"; field: string; value: string }
  | { op: "exists"; field: string };

export interface CohortDefinition {
  key: string;
  name: string;
  description?: string;
  rule: SegmentRule;
}

export interface ExperimentVariant {
  key: string;
  name: string;
  /** Allocation weight in the range 0..1. Must sum to 1 across an experiment. */
  weight: number;
}

export type ExperimentStatus = "draft" | "running" | "paused" | "completed";

export interface ExperimentDefinition {
  id: string;
  key: string;
  name: string;
  status: ExperimentStatus;
  variants: ExperimentVariant[];
  primaryMetric?: string;
  guardrails?: string[];
  targeting?: SegmentRule;
}

export interface RemoteConfigEntry {
  key: string;
  value: unknown;
  updatedAt: string;
  description?: string;
}

export interface ReleaseRecord {
  id: string;
  version: string;
  build?: string | null;
  environment: string;
  commitSha?: string | null;
  notes?: string | null;
  deployedAt: string;
  active: boolean;
  metrics?: Record<string, unknown>;
}

export interface BetaEvent {
  name: string;
  userId?: string;
  sessionId?: string;
  properties?: Record<string, unknown>;
  timestamp: string;
  release?: string;
  experiment?: string;
  variant?: string;
}
