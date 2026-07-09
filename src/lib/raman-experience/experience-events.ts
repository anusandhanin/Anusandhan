/**
 * Raman Experience — event helpers. Shared workflow event bus.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";

export const RAMAN_EVENTS = {
  Requested:              "raman.requested",
  IntentDetected:         "raman.intent.detected",
  PlanGenerated:          "raman.plan.generated",
  ExecutionStarted:       "raman.execution.started",
  ExecutionCompleted:     "raman.execution.completed",
  ResponsePresented:      "raman.response.presented",
  RecommendationGenerated:"raman.recommendation.generated",
  ActionInvoked:          "raman.action.invoked",
} as const;

export type RamanEventName = (typeof RAMAN_EVENTS)[keyof typeof RAMAN_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishRamanEvent(input: {
  user_id: string;
  name: RamanEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("rmn"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "raman-experience",
    name: input.name,
    producer: "raman-experience",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
