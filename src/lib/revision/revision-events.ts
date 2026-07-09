/**
 * Revision — event helpers. Publishes to the shared workflow event bus.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

export const REVISION_EVENTS = {
  Started:         "revision.started",
  Completed:       "revision.completed",
  PlanGenerated:   "revision.plan.generated",
  ItemReviewed:    "revision.item.reviewed",
  PriorityUpdated: "revision.priority.updated",
} as const;

export type RevisionEventName =
  (typeof REVISION_EVENTS)[keyof typeof REVISION_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishRevisionEvent(input: {
  user_id: string;
  name: RevisionEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("rev"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "revision",
    name: input.name,
    producer: "revision",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
