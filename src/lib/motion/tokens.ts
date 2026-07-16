/**
 * Motion & Interaction Tokens (RC1).
 *
 * Single source of truth for durations, easings, and stagger delays.
 * Every animation in the platform should read from these constants
 * rather than hardcoding numbers so motion stays predictable and
 * `prefers-reduced-motion` collapses cleanly.
 */

export const MOTION_DURATION = {
  instant: 0,
  fast:    120,
  base:    200,
  slow:    320,
  slower:  480,
} as const;

export const MOTION_EASING = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  entrance: "cubic-bezier(0, 0, 0, 1)",
  exit:     "cubic-bezier(0.4, 0, 1, 1)",
  emphasized: "cubic-bezier(0.2, 0, 0, 1.2)",
} as const;

export const MOTION_STAGGER = { tight: 30, base: 60, loose: 100 } as const;

/** Detect the user's reduced-motion preference (safe on server). */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Return a duration collapsed to 0 when reduced motion is on. */
export function motionDuration(kind: keyof typeof MOTION_DURATION): number {
  return prefersReducedMotion() ? 0 : MOTION_DURATION[kind];
}

/** Convenience: standard framer-motion transition object. */
export function standardTransition(kind: keyof typeof MOTION_DURATION = "base") {
  return {
    duration: motionDuration(kind) / 1000,
    ease: MOTION_EASING.standard as unknown as [number, number, number, number],
  };
}
