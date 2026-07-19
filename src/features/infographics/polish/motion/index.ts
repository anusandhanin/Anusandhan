/**
 * Motion primitives. Every animation stays ≤250ms and yields to
 * `prefers-reduced-motion`. Consumers use `motionSpec()` for durations
 * and `variants()` for framer-motion configs.
 */

export const MAX_DURATION_MS = 250;

export type MotionKind = "fade" | "scale" | "slide" | "morph" | "shimmer";

interface Spec {
  duration: number;
  easing: string;
}

const SPECS: Record<MotionKind, Spec> = {
  fade: { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  scale: { duration: 200, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  slide: { duration: 220, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  morph: { duration: 240, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  shimmer: { duration: 1200, easing: "linear" },
};

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function motionSpec(kind: MotionKind): Spec {
  const s = SPECS[kind];
  if (prefersReducedMotion() && kind !== "shimmer") return { duration: 0, easing: "linear" };
  return { duration: Math.min(s.duration, MAX_DURATION_MS), easing: s.easing };
}

/** Framer-motion friendly variants keyed by kind. */
export function variants(kind: MotionKind) {
  const { duration } = motionSpec(kind);
  const t = { duration: duration / 1000 };
  switch (kind) {
    case "fade":
      return { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: t };
    case "scale":
      return { initial: { opacity: 0, scale: 0.96 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: 0.98 }, transition: t };
    case "slide":
      return { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 }, transition: t };
    case "morph":
      return { initial: { opacity: 0, scale: 0.98, y: 4 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.98 }, transition: t };
    case "shimmer":
      return { animate: { backgroundPositionX: ["-200%", "200%"] }, transition: { duration: duration / 1000, repeat: Infinity, ease: "linear" } };
  }
}
