/**
 * V8 — Shared motion tokens.
 *
 * One vocabulary for duration and easing so every animation across the
 * platform reads the same. Values match the CSS custom properties in
 * `src/styles.css` where they exist, and mirror the shadcn defaults
 * otherwise. Prefer these over raw `duration-150` / `ease-in-out`
 * utility strings.
 */

export const DURATION = {
  /** 120 ms — micro-interactions: hover, focus, small icon swaps. */
  fast: 120,
  /** 200 ms — default UI transitions: buttons, cards, tabs. */
  base: 200,
  /** 320 ms — panel/sheet transitions, hero reveals. */
  slow: 320,
  /** 520 ms — hero storytelling moments (rare). */
  hero: 520,
} as const;

export const EASE = {
  /** Material "standard" — most in/out UI. */
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  /** Emphasized entrance — hero content, sheets. */
  emphasized: "cubic-bezier(0.05, 0.7, 0.1, 1)",
  /** Emphasized exit — dismissals. */
  exit: "cubic-bezier(0.3, 0, 1, 1)",
} as const;

/**
 * Ready-made Tailwind class strings so consumers don't spell durations
 * or easings by hand.
 *
 * Example:
 *   <div className={cn("transition-colors", MOTION.fast)} />
 */
export const MOTION = {
  fast: "duration-100 ease-[cubic-bezier(0.2,0,0,1)]",
  base: "duration-200 ease-[cubic-bezier(0.2,0,0,1)]",
  slow: "duration-300 ease-[cubic-bezier(0.05,0.7,0.1,1)]",
  hero: "duration-500 ease-[cubic-bezier(0.05,0.7,0.1,1)]",
} as const;

/** Respect prefers-reduced-motion at the caller level. */
export function reducedMotionSafe(motionClass: string): string {
  return `motion-safe:${motionClass}`;
}

export type MotionKey = keyof typeof MOTION;
