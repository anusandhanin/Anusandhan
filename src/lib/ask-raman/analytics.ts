// Lightweight analytics emitter for Raman Studio.
// Consumers (dashboards, telemetry) subscribe via `onRamanEvent`. Keeping this
// dependency-free keeps the streaming path allocation-light.

export type RamanEventName =
  | "conversation_started"
  | "prompt_submitted"
  | "response_completed"
  | "response_cancelled"
  | "resource_generated"
  | "upload_completed"
  | "recommendation_accepted"
  | "coach_action_used"
  | "search_opened"
  | "shortcut_used"
  | "session_started"
  | "session_completed";

export type RamanEvent = {
  name: RamanEventName;
  at: number;
  payload?: Record<string, unknown>;
};

type Listener = (e: RamanEvent) => void;
const listeners = new Set<Listener>();

export function trackRaman(name: RamanEventName, payload?: Record<string, unknown>): void {
  const event: RamanEvent = { name, at: Date.now(), payload };
  for (const fn of listeners) {
    try { fn(event); } catch { /* swallow — analytics must never break UX */ }
  }
  if (typeof window !== "undefined") {
    // Surface into DevTools without noise in production consoles.
    const w = window as unknown as { __ramanEvents?: RamanEvent[] };
    (w.__ramanEvents ||= []).push(event);
    if (w.__ramanEvents.length > 200) w.__ramanEvents.splice(0, w.__ramanEvents.length - 200);
  }
}

export function onRamanEvent(fn: Listener): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
