/**
 * Practice — event helpers.
 * Publishes to the shared workflow event bus. Additive only.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

export const PRACTICE_EVENTS = {
  Started:          "practice.started",
  Completed:        "practice.completed",
  QuestionGenerated:"question.generated",
  QuestionAnswered: "question.answered",
  HintUsed:         "hint.used",
  SolutionViewed:   "solution.viewed",
  MasteryUpdated:   "mastery.updated",
} as const;

export type PracticeEventName =
  (typeof PRACTICE_EVENTS)[keyof typeof PRACTICE_EVENTS];

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishPracticeEvent(input: {
  user_id: string;
  name: PracticeEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("prc"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "practice",
    name: input.name,
    producer: "practice",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
