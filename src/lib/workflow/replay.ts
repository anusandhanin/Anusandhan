import { eventBus } from "./event-bus";
import { eventStore } from "./event-store";
import { workflowStore } from "./workflow-store";
import { deadLetterQueue } from "./dead-letter";
import type { EventRecord } from "./types";

export async function replayEvent(id: string) {
  const evt = await eventStore.get(id);
  if (!evt) return 0;
  return eventBus.replay((e) => e.id === evt.id);
}

export async function replayWorkflow(execution_id: string) {
  return eventBus.replay((e) => e.execution_id === execution_id);
}

export async function replayByCorrelation(correlation_id: string) {
  return eventBus.replay((e) => e.correlation_id === correlation_id);
}

export async function replayByDate(from: string, to: string) {
  return eventBus.replay((e) => e.timestamp >= from && e.timestamp <= to);
}

export async function replayFailed() {
  return eventBus.replay((e) => e.status === "failed");
}

export async function replayDeadLetter() {
  const items = await deadLetterQueue.list();
  for (const item of items) if (item.event_id) await replayEvent(item.event_id);
  return items.length;
}

export async function replayPipeline(workflow_id: string) {
  const execs = await workflowStore.list({ workflow_id });
  let total = 0;
  for (const e of execs) total += await replayWorkflow(e.execution_id);
  return total;
}

export function selectEvents(filter: (e: EventRecord) => boolean) {
  return eventStore.list().then((list) => list.filter(filter));
}
