/**
 * Phase 4 — Sound event scaffolding.
 *
 * A typed registry of celebratory / feedback events and a hook that
 * fires them. No audio engine yet — the hook is a no-op today. When
 * we ship audio, only this file (and an audio provider) changes; every
 * call site keeps working.
 *
 * Usage:
 *   const play = useSoundEvent();
 *   play("quiz_correct");
 */

import { useCallback } from "react";

export const SOUND_EVENTS = {
  study_completed: "study_completed",
  quiz_correct: "quiz_correct",
  quiz_wrong: "quiz_wrong",
  mock_submitted: "mock_submitted",
  achievement_unlocked: "achievement_unlocked",
  planner_finished: "planner_finished",
  card_flip: "card_flip",
  success: "success",
  error: "error",
} as const;

export type SoundEvent = keyof typeof SOUND_EVENTS;

type Listener = (event: SoundEvent) => void;
const listeners = new Set<Listener>();

/** Internal: fan out events to any registered listener (future audio engine). */
function emit(event: SoundEvent) {
  if (typeof window === "undefined") return;
  // Global custom event so external tools (e.g. haptics, analytics) can hook in.
  window.dispatchEvent(new CustomEvent("anusandhan:sound", { detail: { event } }));
  listeners.forEach((l) => {
    try {
      l(event);
    } catch {
      /* isolate broken listeners */
    }
  });
}

/** Register a sound listener. Returns an unsubscribe fn. */
export function registerSoundListener(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hook that returns a stable `play(event)` function. No audio yet. */
export function useSoundEvent() {
  return useCallback((event: SoundEvent) => emit(event), []);
}

/** Imperative variant for non-hook contexts (e.g. reducers, callbacks). */
export function playSoundEvent(event: SoundEvent) {
  emit(event);
}
