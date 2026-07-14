/**
 * Universal capability lifecycle states + event names.
 * Every registered capability emits into this same pipeline.
 */

export type CapabilityLifecycleState =
  | "idle"
  | "recommended"
  | "started"
  | "active"
  | "paused"
  | "completed"
  | "reviewed"
  | "archived";

export const CAPABILITY_EVENTS = {
  Registered: "capability.registered",
  Started: "capability.started",
  Resumed: "capability.resumed",
  Paused: "capability.paused",
  Completed: "capability.completed",
  Recommended: "capability.recommended",
  Scheduled: "capability.scheduled",
  Abandoned: "capability.abandoned",
  Reviewed: "capability.reviewed",
  Shared: "capability.shared",
  Generated: "capability.generated",
  Synced: "capability.synced",
} as const;

export type CapabilityEventName =
  (typeof CAPABILITY_EVENTS)[keyof typeof CAPABILITY_EVENTS];
