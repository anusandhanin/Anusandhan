/**
 * Focus Lifecycle — a tiny, framework-agnostic event bus that the
 * Focus Engine and any module can use to react to Focus Mode
 * transitions without touching the primitive `useFocusMode` hook.
 *
 * Events are intentionally minimal: enter, exit, pause (window blur
 * while active), resume (window focus while active), complete
 * (session ended having met its goal) and interrupted (ended before
 * goal / via unload).
 *
 * Nothing here mutates React state; consumers subscribe with
 * `onFocusEvent(name, fn)` and receive an `unsubscribe` callback.
 */

import type { FocusModule } from "./deep-focus-analytics";

export type FocusLifecycleEvent =
  | "focus:enter"
  | "focus:exit"
  | "focus:pause"
  | "focus:resume"
  | "focus:complete"
  | "focus:interrupted";

export interface FocusLifecyclePayload {
  module: FocusModule;
  profileId?: string;
  started_at?: string;
  ended_at?: string;
  duration_ms?: number;
  goalMet?: boolean;
}

type Handler = (payload: FocusLifecyclePayload) => void;

const listeners = new Map<FocusLifecycleEvent, Set<Handler>>();

export function onFocusEvent(event: FocusLifecycleEvent, handler: Handler): () => void {
  let set = listeners.get(event);
  if (!set) { set = new Set(); listeners.set(event, set); }
  set.add(handler);
  return () => { set!.delete(handler); };
}

export function emitFocusEvent(event: FocusLifecycleEvent, payload: FocusLifecyclePayload): void {
  const set = listeners.get(event);
  if (set) for (const fn of set) { try { fn(payload); } catch { /* ignore */ } }
  // Mirror onto window so plain DOM code can also observe.
  if (typeof window !== "undefined") {
    try { window.dispatchEvent(new CustomEvent(`anusandhan:${event}`, { detail: payload })); } catch { /* ignore */ }
  }
}

/** Convenience helpers for the common transitions. */
export const focusLifecycle = {
  enter:       (p: FocusLifecyclePayload) => emitFocusEvent("focus:enter", p),
  exit:        (p: FocusLifecyclePayload) => emitFocusEvent("focus:exit", p),
  pause:       (p: FocusLifecyclePayload) => emitFocusEvent("focus:pause", p),
  resume:      (p: FocusLifecyclePayload) => emitFocusEvent("focus:resume", p),
  complete:    (p: FocusLifecyclePayload) => emitFocusEvent("focus:complete", p),
  interrupted: (p: FocusLifecyclePayload) => emitFocusEvent("focus:interrupted", p),
};
