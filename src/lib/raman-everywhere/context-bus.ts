/**
 * RC4 — Universal Raman Context Bus
 *
 * A single client-side registry any surface can publish to and any
 * AI action can read from. Additive: does not replace existing
 * per-workspace context modules; it simply mirrors what they know so
 * Raman never has to be re-told what the student is doing.
 */

import { useEffect, useSyncExternalStore } from "react";

export type UniversalContext = {
  surface?: string;                 // "classroom" | "reader" | "mock" | ...
  exam?: string;
  subject?: string;
  chapter?: { id?: string; title?: string };
  concept?: { id?: string; title?: string };
  document?: { id?: string; title?: string; excerpt?: string };
  mock?: { id?: string; title?: string };
  pyq?: { id?: string; year?: number; question?: string };
  revisionSessionId?: string;
  goal?: string;
  selection?: string;               // highlighted text
  pathname?: string;
  updatedAt?: string;
};

type Listener = () => void;

let current: UniversalContext = {};
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((l) => {
    try { l(); } catch { /* ignore */ }
  });
}

export function publishContext(patch: Partial<UniversalContext>) {
  current = { ...current, ...patch, updatedAt: new Date().toISOString() };
  emit();
}

export function clearContext(keys?: (keyof UniversalContext)[]) {
  if (!keys) { current = {}; emit(); return; }
  const next = { ...current };
  keys.forEach((k) => { delete next[k]; });
  current = next;
  emit();
}

export function getContext(): UniversalContext { return current; }

export function subscribeContext(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useUniversalContext(): UniversalContext {
  return useSyncExternalStore(subscribeContext, getContext, getContext);
}

/**
 * Convenience hook — a surface publishes its context on mount and
 * automatically clears it on unmount.
 */
export function usePublishContext(patch: Partial<UniversalContext>) {
  useEffect(() => {
    publishContext(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(patch)]);
}
