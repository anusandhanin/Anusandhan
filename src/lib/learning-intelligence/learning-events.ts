/**
 * Learning Intelligence — event helpers.
 * Publishes to the shared workflow event bus. Additive only.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

export const LEARNING_EVENTS = {
  ProfileUpdated:         "learning.profile.updated",
  PriorityChanged:        "learning.priority.changed",
  InsightGenerated:       "learning.insight.generated",
  RecommendationGenerated:"learning.recommendation.generated",
  NextActionGenerated:    "next.action.generated",
} as const;

export type LearningEventName =
  (typeof LEARNING_EVENTS)[keyof typeof LEARNING_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishLearningEvent(input: {
  user_id: string;
  name: LearningEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("lrn"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "learning-intelligence",
    name: input.name,
    producer: "learning-intelligence",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
