/**
 * Mock Tests Launch Contract — the single orchestration payload every
 * entry point (Home, Classroom, Exam Hub, Raman, Search, Recommendations,
 * Learning Journey, future surfaces) uses to launch the shared Mock
 * Test engine.
 *
 * The URL stays stable at `/ai/mock-tests`. Behaviour is resolved from
 * this payload (delivered via the launch-bus) rather than query params.
 */

export type MockLaunchSource =
  | "home"
  | "classroom"
  | "exam-hub"
  | "search"
  | "raman"
  | "learning-journey"
  | "recommendation"
  | "daily-mission"
  | "profile"
  | "notification"
  | "planner"
  | "mistake-book"
  | "unknown";

export type MockLaunchMode =
  | "resume"
  | "create"
  | "review"
  | "adaptive"
  | "full"
  | "sectional"
  | "pyq"
  | "timed"
  | "untimed"
  | "weak-area"
  | "revision"
  | "retry-incorrect"
  | "topic";

export type MockLaunchScope = "chapter" | "subject" | "exam" | "topic" | "generic";

/**
 * Learning intent — the *why* behind a launch. Used by the adaptive
 * intelligence layer to select presets, tune personalization and route
 * the student naturally through Learn → Practice → Analyze → Improve →
 * Revise → Re-test. Optional so legacy callers keep working.
 */
export type MockLearningIntent =
  | "revision"
  | "practice"
  | "assessment"
  | "weak-topic"
  | "exam-readiness"
  | "confidence-check"
  | "daily-mission"
  | "streak"
  | "recommendation"
  | "recovery"
  | "scheduled"
  | "review";

export interface MockLaunchMetadata {
  examId?: string;
  examName?: string;
  subjectId?: string;
  subject?: string;
  chapterId?: string;
  chapter?: string;
  topic?: string;
  attemptId?: string;
  recommendationId?: string;
  difficulty?: "easy" | "medium" | "hard" | "expert";
  weakTopics?: string[];
  readiness?: number;
  label?: string;
  /** Free-form pass-through for future entry points. */
  extras?: Record<string, unknown>;
}

export interface MockLaunchPayload {
  source: MockLaunchSource;
  mode: MockLaunchMode;
  scope: MockLaunchScope;
  /** Adaptive intent — drives preset selection and personalization. */
  intent?: MockLearningIntent;
  metadata?: MockLaunchMetadata;
  /** Populated automatically by the bus. */
  issuedAt?: number;
}

export const MOCK_LAUNCH_ROUTE = "/ai/mock-tests" as const;
