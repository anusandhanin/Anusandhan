/**
 * Study Workspace — event helpers.
 *
 * Publishes workspace lifecycle events onto the shared workflow event bus
 * so Analytics / Observability / Missions consume them without a reverse
 * dependency on the workspace module. Fire-and-forget; never throws.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const WORKSPACE_EVENTS = {
  Opened: "workspace.opened",
  Closed: "workspace.closed",
  Changed: "workspace.changed",
  PanelOpened: "panel.opened",
  PanelClosed: "panel.closed",
  PanelResized: "panel.resized",
  PanelMoved: "panel.moved",
  PresetLoaded: "preset.loaded",
  PresetSaved: "preset.saved",
} as const;

export type WorkspaceEventName =
  (typeof WORKSPACE_EVENTS)[keyof typeof WORKSPACE_EVENTS];

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export type WorkspaceEventInput = {
  user_id: string;
  name: WorkspaceEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
};

export function publishWorkspaceEvent(input: WorkspaceEventInput): void {
  const record: EventRecord = {
    id: genId("ws"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "workspace",
    name: input.name,
    producer: "study-workspace",
    payload: { ...(input.payload ?? {}), user_id: input.user_id },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
