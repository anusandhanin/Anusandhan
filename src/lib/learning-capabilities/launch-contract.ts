/**
 * Universal LearningLaunchPayload — the single contract every capability
 * launches with. Feature-specific payloads (e.g. MockLaunchPayload) are
 * mapped in/out via adapters registered on the capability definition, so
 * legacy callers keep working while new callers speak the universal shape.
 */

import type { LearningContext } from "./context";
import type { LearningIntent } from "./intents";

export type LearningLaunchSource =
  | "home" | "classroom" | "reader" | "notes" | "flashcards"
  | "quiz" | "mock-tests" | "pyq" | "study-session" | "revision"
  | "mind-map" | "whiteboard" | "concept" | "planner" | "mistake-book"
  | "knowledge-graph" | "exam-hub" | "raman" | "search"
  | "recommendation" | "notification" | "daily-mission"
  | "profile" | "unknown";

export interface LearningLaunchPayload {
  capability: string;
  intent?: LearningIntent;
  source: LearningLaunchSource;
  context?: LearningContext;
  metadata?: Record<string, unknown>;
  recommendationId?: string;
  sessionId?: string;
  attemptId?: string;
  /** Deep link into the capability once it mounts (route-relative). */
  deepLink?: string;
  /** Which UI surface / component initiated the launch. */
  featureOrigin?: string;
  /** Populated automatically by the orchestrator. */
  issuedAt?: number;
}
