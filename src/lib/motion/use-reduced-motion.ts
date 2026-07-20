/**
 * Phase 4 — Reduced motion hook.
 *
 * Reactive wrapper around `(prefers-reduced-motion: reduce)`. Prefer this
 * over reading the media query ad hoc so the value stays in sync when the
 * user toggles the OS setting while the app is open.
 */

import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(QUERY);
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  return reduced;
}

/** Convenience — pick between full and reduced values. */
export function withReducedMotion<T>(reduced: boolean, full: T, minimal: T): T {
  return reduced ? minimal : full;
}
