/**
 * Study Planner + Mistake Book integration helpers for Mock Tests.
 *
 * These are pure builders — they return MockLaunchPayloads that any
 * caller can feed to `launchMockTest` / `useLaunchMockTest`. No new
 * scheduling logic, no new mistake storage.
 */

import type { MockLaunchPayload } from "./launch-contract";

// -----------------------------------------------------------------------------
// Study Planner
// -----------------------------------------------------------------------------

export type PlannerMockKind = "mock" | "revision" | "recovery" | "confidence" | "full-length";

export interface PlannerMockSlot {
  kind: PlannerMockKind;
  when: string; // ISO timestamp
  title: string;
  payload: MockLaunchPayload;
}

/** Turn a planner block into a launch payload the engine already understands. */
export function scheduleMockPayload(kind: PlannerMockKind, opts: {
  examName?: string;
  subject?: string;
  chapter?: string;
  label?: string;
} = {}): MockLaunchPayload {
  const base = { examName: opts.examName, subject: opts.subject, chapter: opts.chapter, label: opts.label };
  switch (kind) {
    case "full-length":
      return { source: "planner", mode: "full", scope: "exam", intent: "exam-readiness", metadata: base };
    case "revision":
      return { source: "planner", mode: "revision", scope: "generic", intent: "revision", metadata: base };
    case "recovery":
      return { source: "planner", mode: "retry-incorrect", scope: "generic", intent: "recovery", metadata: base };
    case "confidence":
      return { source: "planner", mode: "create", scope: "generic", intent: "confidence-check", metadata: base };
    case "mock":
    default:
      return { source: "planner", mode: "create", scope: "generic", intent: "scheduled", metadata: base };
  }
}

/**
 * Suggest planner slots based on days until exam. The Study Planner
 * page uses its own scheduling engine; this helper just proposes
 * mock-shaped blocks it can drop into that schedule.
 */
export function suggestPlannerMockSlots(opts: {
  examName?: string;
  daysUntilExam?: number;
  now?: number;
}): PlannerMockSlot[] {
  const now = opts.now ?? Date.now();
  const daysOut = opts.daysUntilExam;
  const day = 86_400_000;
  const slots: PlannerMockSlot[] = [];

  const push = (kind: PlannerMockKind, offsetDays: number, title: string) => {
    slots.push({
      kind, when: new Date(now + offsetDays * day).toISOString(), title,
      payload: scheduleMockPayload(kind, { examName: opts.examName, label: title }),
    });
  };

  if (daysOut != null && daysOut > 0) {
    if (daysOut <= 7) push("full-length", 1, "Full-length rehearsal");
    if (daysOut > 7 && daysOut <= 30) push("full-length", 7, "Weekly full-length");
    push("revision", 2, "Revision mock");
    push("recovery", 4, "Recovery mock");
    push("confidence", 5, "Confidence check");
  } else {
    push("mock", 1, "Practice mock");
    push("revision", 3, "Revision mock");
  }
  return slots;
}

// -----------------------------------------------------------------------------
// Mistake Book
// -----------------------------------------------------------------------------

export type MistakeMockAction =
  | "retry-now"
  | "retry-in-3-days"
  | "retry-in-7-days"
  | "generate-notes"
  | "ask-raman"
  | "review-concept";

export interface MistakeMockPlan {
  action: MistakeMockAction;
  scheduledFor?: string; // ISO
  payload?: MockLaunchPayload;
}

/**
 * Build a mock-launch plan for a Mistake Book action. Non-launch
 * actions (notes / raman / concept) return no payload — the caller
 * routes them to the existing surfaces.
 */
export function mistakeBookMockPlan(action: MistakeMockAction, opts: {
  examName?: string;
  subject?: string;
  chapter?: string;
  questionIds?: string[];
  now?: number;
} = {}): MistakeMockPlan {
  const now = opts.now ?? Date.now();
  const day = 86_400_000;
  const base = {
    source: "mistake-book" as const,
    mode: "retry-incorrect" as const,
    scope: "generic" as const,
    intent: "recovery" as const,
    metadata: {
      examName: opts.examName,
      subject: opts.subject,
      chapter: opts.chapter,
      label: "Retry mistakes",
      extras: opts.questionIds ? { incorrectQuestionIds: opts.questionIds } : undefined,
    },
  };
  switch (action) {
    case "retry-now":
      return { action, payload: base };
    case "retry-in-3-days":
      return { action, scheduledFor: new Date(now + 3 * day).toISOString(), payload: { ...base, intent: "scheduled" } };
    case "retry-in-7-days":
      return { action, scheduledFor: new Date(now + 7 * day).toISOString(), payload: { ...base, intent: "scheduled" } };
    case "generate-notes":
    case "ask-raman":
    case "review-concept":
      return { action };
  }
}
