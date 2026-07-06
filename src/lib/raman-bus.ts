// Central bus for Raman action chips. Every chip in Tutor / Diagram Studio /
// Study Workspace / Flashcards / Notes / Quiz / Mentor / PDF Ask Raman
// dispatches through this so the receiving AI surface actually runs the
// prompt, and every chip can reflect the live pressed / loading state.

import { useSyncExternalStore } from "react";

export type RamanAction = { prompt: string; label?: string; source?: string };

const EV_ACTION = "raman:action";
const EV_BUSY = "raman:busy";

// ── Bus state ────────────────────────────────────────────────────────────

type BusState = { busy: boolean; lastPrompt: string | null; lastLabel: string | null };
let state: BusState = { busy: false, lastPrompt: null, lastLabel: null };
const SERVER_STATE: BusState = { busy: false, lastPrompt: null, lastLabel: null };
const listeners = new Set<() => void>();
function emit() { for (const l of listeners) l(); }

// ── Public dispatch API ──────────────────────────────────────────────────

/** Fire a chip action. AI surfaces listen to `raman:action` and run it. */
export function dispatchRamanAction(prompt: string, meta?: { label?: string; source?: string }) {
  if (typeof window === "undefined") return;
  const next: BusState = { busy: true, lastPrompt: prompt, lastLabel: meta?.label ?? null };
  const changed = state.busy !== next.busy || state.lastPrompt !== next.lastPrompt || state.lastLabel !== next.lastLabel;
  if (changed) {
    state = next;
    emit();
  }
  const detail: RamanAction = { prompt, label: meta?.label, source: meta?.source };
  window.dispatchEvent(new CustomEvent(EV_ACTION, { detail }));
  // Safety net: clear busy if no surface acknowledges within 30s
  window.clearTimeout((dispatchRamanAction as any)._t);
  (dispatchRamanAction as any)._t = window.setTimeout(() => {
    if (state.busy) setRamanBusy(false);
  }, 30_000);
}

/** AI surfaces call this when their mutation starts/ends to sync chip UI. */
export function setRamanBusy(busy: boolean) {
  if (typeof window === "undefined") return;
  if (state.busy === busy) return;
  state = { ...state, busy };
  if (!busy) state = { ...state, lastPrompt: null, lastLabel: null };
  emit();
  window.dispatchEvent(new CustomEvent(EV_BUSY, { detail: { busy } }));
}

// ── React hooks ──────────────────────────────────────────────────────────

function subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
function getSnapshot() { return state; }
function getServerSnapshot(): BusState { return SERVER_STATE; }

export function useRamanBus(): BusState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Subscribe to raman:action events. Call inside a `useEffect` in each AI
 * surface (Tutor, Nova, Doubt Solver, PDF Ask Raman, etc.) so chip clicks
 * actually invoke the model.
 */
export function onRamanAction(handler: (a: RamanAction) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const wrapped = (e: Event) => {
    const detail = (e as CustomEvent<RamanAction | string>).detail;
    if (!detail) return;
    if (typeof detail === "string") handler({ prompt: detail });
    else handler(detail);
  };
  window.addEventListener(EV_ACTION, wrapped as EventListener);
  return () => window.removeEventListener(EV_ACTION, wrapped as EventListener);
}
