/**
 * Adaptive Learning Journey Engine — core types.
 *
 * A journey is an ordered sequence of capability launches. Capabilities
 * remain independent; journeys sit above them (LCR ← LIE ← LPE ← ALJE).
 * Nothing here fetches, launches or duplicates existing engines — the
 * engine composes payloads and hands them to the Learning Orchestrator.
 */

import type {
  CapabilityId,
  LearningContext,
  LearningIntent,
  LearningLaunchPayload,
  LearningLaunchSource,
} from "@/lib/learning-capabilities";

export type JourneyGoal =
  | "quick-revision" | "deep-study" | "exam-sprint" | "recovery"
  | "concept-mastery" | "confidence-builder" | "daily-mission"
  | "weekend-revision" | "exam-countdown" | "custom";

export type JourneyEnergy = "low" | "medium" | "high";
export type JourneyDifficulty = "easy" | "medium" | "hard" | "expert";

export type JourneyStatus =
  | "generated" | "active" | "paused" | "completed"
  | "abandoned" | "skipped" | "replanned";

export interface JourneyStepCompletionRules {
  minMinutes?: number;
  maxMinutes?: number;
  requireOutcome?: "attempted" | "passed" | "completed";
}

export interface JourneyStepAdaptiveRules {
  /** Skip this step when accuracy from the previous assessment falls below. */
  skipIfAccuracyBelow?: number;
  /** Skip this step when accuracy from the previous assessment exceeds. */
  skipIfAccuracyAbove?: number;
  /** Skip this step when the user is tired / low energy. */
  skipIfFatigued?: boolean;
  /** Insert a recovery detour when the previous step fails. */
  detourOnFailure?: JourneyStep[];
}

export interface JourneyStep {
  id: string;
  capability: CapabilityId;
  intent?: LearningIntent;
  title: string;
  description?: string;
  estimatedMinutes: number;
  optional?: boolean;
  requiredContext?: Array<keyof LearningContext>;
  completion?: JourneyStepCompletionRules;
  adaptive?: JourneyStepAdaptiveRules;
  /** Base payload; the engine fills in source / recommendationId / sessionId. */
  payload: Omit<LearningLaunchPayload, "source" | "issuedAt"> & {
    source?: LearningLaunchSource;
  };
}

export interface JourneySuccessMetric {
  key: string;
  target: number;
  unit?: "accuracy" | "score" | "minutes" | "concepts" | "streak";
}

export interface JourneyEntryConditions {
  minMinutesAvailable?: number;
  maxMinutesAvailable?: number;
  requiresExamPressure?: "any" | "approaching" | "imminent" | "critical";
  requiresRevisionLoad?: number;
  requiresLowConfidence?: boolean;
  requiresMomentum?: number;
}

export interface JourneyCompletionConditions {
  allRequiredSteps?: boolean;
  minCompletedSteps?: number;
  minMinutes?: number;
}

export interface JourneyDefinition {
  id: string;
  title: string;
  description: string;
  goal: JourneyGoal;
  estimatedMinutes: [number, number];
  difficulty: JourneyDifficulty;
  energy: JourneyEnergy;
  steps: JourneyStep[];
  entry?: JourneyEntryConditions;
  completion?: JourneyCompletionConditions;
  successMetrics?: JourneySuccessMetric[];
  fallback?: JourneyStep[];
  recommendationPriority?: number;
  learningOutcomes?: string[];
  tags?: string[];
}

export interface JourneyStepProgress {
  stepId: string;
  status: "pending" | "active" | "completed" | "skipped" | "failed";
  startedAt?: string;
  endedAt?: string;
  outcome?: {
    accuracy?: number;
    score?: number;
    mistakes?: number;
    concepts?: string[];
    notes?: string;
  };
}

export interface JourneyInstance {
  id: string;
  userId: string;
  definitionId: string;
  title: string;
  goal: JourneyGoal;
  status: JourneyStatus;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  pausedAt?: string;
  totalEstimatedMinutes: number;
  minutesSpent: number;
  currentStepIndex: number;
  steps: JourneyStep[];
  progress: JourneyStepProgress[];
  context?: LearningContext;
  rationale: string;
  reasons: string[];
  adaptationsApplied: string[];
  successMetrics?: JourneySuccessMetric[];
  source?: LearningLaunchSource;
}
