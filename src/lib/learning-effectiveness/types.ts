/**
 * Learning Effectiveness Framework — core types.
 *
 * Evidence-driven evaluation layer that sits above LCR / LPE / LIE /
 * ALJE. It observes outcomes emitted by existing engines, compares them
 * against declared expectations, and produces effectiveness scores.
 * Never orchestrates and never duplicates existing analytics.
 */

import type {
  CapabilityId,
  LearningIntent,
} from "@/lib/learning-capabilities";
import type { JourneyGoal } from "@/lib/learning-journeys";

export type EvidenceMetric =
  | "retention" | "confidence" | "mastery" | "accuracy"
  | "completion" | "engagement" | "review_rate"
  | "recommendation_acceptance" | "reattempt_performance";

export type EvidenceSource =
  | "mock" | "quiz" | "flashcards" | "reader" | "notes" | "revision"
  | "mistake-book" | "journey" | "planner" | "raman" | "knowledge-graph"
  | "recommendation" | "manual";

export interface ExpectedOutcome {
  metric: EvidenceMetric;
  direction: "increase" | "decrease" | "stable";
  targetDelta?: number;    // e.g. +0.07 retention
  minSample?: number;      // evidence points before this is scored
  windowDays?: number;     // how long to keep collecting
}

export type RecommendationLifecycle =
  | "recommended" | "shown" | "accepted" | "ignored"
  | "dismissed" | "started" | "completed" | "successful"
  | "failed" | "expired";

export interface RecommendationRecord {
  id: string;
  userId: string;
  capability: CapabilityId;
  intent?: LearningIntent;
  reason: string;
  expected?: ExpectedOutcome[];
  status: RecommendationLifecycle;
  createdAt: string;
  updatedAt: string;
  strategyId?: string;
  journeyId?: string;
  experimentArm?: string;
  metadata?: Record<string, unknown>;
}

export interface OutcomeObservation {
  id: string;
  userId: string;
  source: EvidenceSource;
  metric: EvidenceMetric;
  value: number;
  delta?: number;
  observedAt: string;
  capability?: CapabilityId;
  journeyId?: string;
  strategyId?: string;
  recommendationId?: string;
  metadata?: Record<string, unknown>;
}

export interface EffectivenessScore {
  overall: number;             // 0..1
  components: Partial<Record<EvidenceMetric, number>>;
  sample: number;
  confidence: number;          // 0..1 — data sufficiency
  updatedAt: string;
}

export interface StrategyDefinition {
  id: string;
  title: string;
  description: string;
  steps: Array<{ capability: CapabilityId; intent?: LearningIntent }>;
  expected?: ExpectedOutcome[];
  tags?: string[];
}

export interface StrategyEffectiveness {
  strategyId: string;
  runs: number;
  completions: number;
  completionRate: number;
  averageGain: Partial<Record<EvidenceMetric, number>>;
  score: EffectivenessScore;
}

export interface JourneyEffectiveness {
  journeyDefinitionId: string;
  goal: JourneyGoal;
  runs: number;
  completions: number;
  completionRate: number;
  averageDurationMin: number;
  interruptionRate: number;
  recoveryEvents: number;
  learningGain: Partial<Record<EvidenceMetric, number>>;
  dropOffStep?: string;
  score: EffectivenessScore;
}

export interface CapabilityEffectiveness {
  capability: CapabilityId;
  contributions: number;
  averageContribution: Partial<Record<EvidenceMetric, number>>;
  score: EffectivenessScore;
}

export interface ExperimentDefinition {
  id: string;
  title: string;
  description: string;
  arms: Array<{ id: string; description: string; weight: number }>;
  metric: EvidenceMetric;
  successThreshold: number;
  minSample: number;
  enabled: boolean;
  rollbackOn?: { metric: EvidenceMetric; drop: number };
}

export interface ExperimentResultArm {
  armId: string;
  runs: number;
  averageOutcome: number;
  score: EffectivenessScore;
}

export interface ExperimentResult {
  experimentId: string;
  arms: ExperimentResultArm[];
  winner?: string;
  rollback: boolean;
  updatedAt: string;
}
