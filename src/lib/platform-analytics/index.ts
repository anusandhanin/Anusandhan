/**
 * Universal Platform Analytics Layer (RC1).
 *
 * A single fire-and-forget pipeline every module funnels through so
 * event names, payload shape, and consumers (event bus, focus stats,
 * timeline aggregator) stay consistent. Wraps the existing workflow
 * `eventBus` and never blocks the UI thread.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export type PlatformEventCategory =
  | "session" | "focus" | "reading" | "quiz" | "mock"
  | "flashcards" | "notes" | "raman" | "revision"
  | "mindmap" | "pdf" | "navigation" | "achievement";

export interface PlatformEventInput {
  user_id: string;
  name: string;                     // e.g. "quiz.completed"
  category: PlatformEventCategory;
  correlation_id?: string;
  session_id?: string;
  activity_id?: string;
  payload?: Record<string, unknown>;
}

function uid(p: string) {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const queue: EventRecord[] = [];
let flushing = false;

async function flush(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    while (queue.length) {
      const rec = queue.shift()!;
      try { await eventBus.publish(rec); } catch { /* swallow, analytics is best-effort */ }
    }
  } finally { flushing = false; }
}

/** Fire-and-forget. Safe from any module, hook, or effect. */
export function trackEvent(input: PlatformEventInput): void {
  const rec: EventRecord = {
    id: uid("evt"),
    correlation_id: input.correlation_id ?? uid("cor"),
    timestamp: new Date().toISOString(),
    category: input.category,
    name: input.name,
    producer: "platform-analytics",
    payload: {
      ...(input.payload ?? {}),
      user_id: input.user_id,
      session_id: input.session_id,
      activity_id: input.activity_id,
    },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  queue.push(rec);
  void Promise.resolve().then(flush);
}

/** Convenience helpers for the highest-volume events. */
export const platformAnalytics = {
  sessionStarted: (u: string, session_id: string) =>
    trackEvent({ user_id: u, name: "session.started", category: "session", session_id }),
  sessionEnded: (u: string, session_id: string, payload?: Record<string, unknown>) =>
    trackEvent({ user_id: u, name: "session.ended", category: "session", session_id, payload }),
  activityStarted: (u: string, session_id: string, activity_id: string, module: string) =>
    trackEvent({ user_id: u, name: "activity.started", category: "session", session_id, activity_id, payload: { module } }),
  activityEnded: (u: string, session_id: string, activity_id: string, module: string, duration_ms: number) =>
    trackEvent({ user_id: u, name: "activity.ended", category: "session", session_id, activity_id, payload: { module, duration_ms } }),
  focusEntered: (u: string, module: string, profile: string) =>
    trackEvent({ user_id: u, name: "focus.entered", category: "focus", payload: { module, profile } }),
  focusExited: (u: string, module: string, profile: string, duration_ms: number) =>
    trackEvent({ user_id: u, name: "focus.exited", category: "focus", payload: { module, profile, duration_ms } }),
  achievementEarned: (u: string, code: string, meta?: Record<string, unknown>) =>
    trackEvent({ user_id: u, name: "achievement.earned", category: "achievement", payload: { code, ...meta } }),
};
