/**
 * Raman Mentor — event constants + publisher.
 * Uses the shared workflow event bus. Additive only.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

export const MENTOR_EVENTS = {
  ProfileUpdated:        "mentor.profile.updated",
  PlanGenerated:         "mentor.plan.generated",
  WeakTopicDetected:     "mentor.weaktopic.detected",
  BurnoutDetected:       "mentor.burnout.detected",
  MotivationSent:        "mentor.motivation.sent",
  ReadinessUpdated:      "mentor.readiness.updated",
  InterventionTriggered: "mentor.intervention.triggered",
  WeeklyReviewReady:     "mentor.review.weekly.ready",
} as const;

export type MentorEventName = (typeof MENTOR_EVENTS)[keyof typeof MENTOR_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishMentorEvent(input: {
  user_id: string;
  name: MentorEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("mnt"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "raman-mentor",
    name: input.name,
    producer: "raman-mentor",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
