/**
 * Study Session — event helpers. Shared workflow event bus.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

export const SESSION_EVENTS = {
  Started:          "session.started",
  StepCompleted:    "session.step.completed",
  Adapted:          "session.adapted",
  Paused:           "session.paused",
  Resumed:          "session.resumed",
  Completed:        "session.completed",
  SummaryGenerated: "session.summary.generated",
} as const;

export type SessionEventName =
  (typeof SESSION_EVENTS)[keyof typeof SESSION_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishSessionEvent(input: {
  user_id: string;
  name: SessionEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("stu"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "study-session",
    name: input.name,
    producer: "study-session",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
