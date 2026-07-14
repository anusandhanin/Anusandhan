/**
 * LearningCapability descriptor.
 *
 * Every learning feature registers one of these. The registry is the only
 * thing that knows the full set — features never import each other.
 *
 * All function-typed members are optional. A minimum viable capability
 * only needs `id`, `title`, `workspace`, and `launch`.
 */

import type { LearningContext } from "./context";
import type { LearningIntent } from "./intents";
import type { LearningLaunchPayload } from "./launch-contract";

export type CapabilityId =
  | "notes" | "quiz" | "flashcards" | "mock-tests" | "pyqs"
  | "study-sessions" | "reader" | "mind-maps" | "whiteboard"
  | "concept-pages" | "revision" | "resources" | "assignments"
  | "mistake-book" | "revision-calendar" | "study-planner"
  | "daily-mission" | "knowledge-graph" | "current-affairs"
  | "exam-readiness" | "raman-tutor" | "raman-mentor"
  // Extensible — plugin authors may register new ids.
  | (string & {});

export type CapabilityWorkspace =
  | "classroom" | "exam-hub" | "raman" | "home" | "planner"
  | "reader" | "revision" | "profile" | "standalone";

export interface CapabilityRecommendation {
  capability: CapabilityId;
  intent?: LearningIntent;
  title: string;
  reason: string;
  priority: number;
  payload: LearningLaunchPayload;
}

export interface CapabilityAnalyticsSnapshot {
  capability: CapabilityId;
  attempts?: number;
  timeSpentMin?: number;
  accuracyPct?: number;
  masteryPct?: number;
  retentionPct?: number;
  confidencePct?: number;
  progressPct?: number;
  lastActiveAt?: string;
  extras?: Record<string, unknown>;
}

export interface CapabilityLearningEvent {
  capability: CapabilityId;
  name: string;
  intent?: LearningIntent;
  at: string;
  metadata?: Record<string, unknown>;
}

export interface CapabilitySearchIntent {
  patterns: RegExp[];
  intent: LearningIntent;
  reason: string;
  priority?: number;
}

export interface LearningCapability {
  id: CapabilityId;
  title: string;
  description?: string;
  icon?: string;
  workspace: CapabilityWorkspace;

  /** Contexts this capability can meaningfully handle. */
  supportedContexts?: Array<keyof LearningContext | "any">;
  supportedIntents?: LearningIntent[];

  /** Feature-flag gate. If provided and returns false, capability is hidden. */
  featureFlags?: () => boolean;
  permissions?: (ctx: LearningContext) => boolean;

  /** Other capabilities this one prefers to chain into. */
  dependencies?: CapabilityId[];

  /** UI surfaces this capability wants to appear on. */
  entryPoints?: Array<
    "home" | "classroom" | "exam-hub" | "planner" | "raman"
    | "search" | "notification" | "reader" | "profile"
  >;

  /** Actions a student can take after finishing this capability. */
  exitActions?: CapabilityId[];
  postCompletionActions?: CapabilityId[];

  /** Higher wins when the recommendation engine ranks candidates. */
  recommendationPriority?: number;

  // --- lifecycle hooks (all optional) ---
  launch: (payload: LearningLaunchPayload) => void | Promise<void>;
  resume?: (payload: LearningLaunchPayload) => void | Promise<void>;
  recommend?: (
    ctx: LearningContext,
  ) => CapabilityRecommendation[] | Promise<CapabilityRecommendation[]>;
  analytics?: (
    ctx: LearningContext,
  ) => CapabilityAnalyticsSnapshot | Promise<CapabilityAnalyticsSnapshot | null> | null;
  learningEvents?: (
    ctx: LearningContext,
  ) => CapabilityLearningEvent[] | Promise<CapabilityLearningEvent[]>;
  searchIntents?: () => CapabilitySearchIntent[];
}
