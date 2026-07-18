/**
 * Flashcards V5 — motion tokens.
 *
 * One easing language for every animation in the Flashcards surface.
 * Cards never jump. Buttons never snap. Progress fills continuously.
 * Focus rings animate softly. When `prefers-reduced-motion` is set,
 * durations collapse to 0 and springs become instantaneous.
 */

export const EASE = {
  /** Standard "material" ease-out for enters. */
  out: [0.16, 1, 0.3, 1] as const,
  /** Symmetric ease for reversible interactions (flip, dialog). */
  inOut: [0.65, 0, 0.35, 1] as const,
  /** Gentle ease-in for exits — never abrupt. */
  in: [0.7, 0, 0.84, 0] as const,
} as const;

export const DURATION = {
  micro: 0.14,   // hover tint, focus ring
  short: 0.24,   // button press, chip enter
  base: 0.36,    // card face reveal, panel enter
  card: 0.55,    // flip
  long: 0.9,     // reflection celebrate
} as const;

export const SPRING = {
  /** Card body — heavy, calm. */
  card: { stiffness: 220, damping: 30, mass: 0.9 } as const,
  /** Small UI — chips, buttons. */
  ui: { stiffness: 320, damping: 26, mass: 0.6 } as const,
  /** Progress bar — critically-damped fill. */
  progress: { stiffness: 140, damping: 24 } as const,
} as const;

/**
 * Apply reduced-motion overrides. Callers pass the value returned by
 * framer-motion's `useReducedMotion()` (or a media-query result). When
 * true, we return a spec that renders the same visual END state with
 * no interpolation — never a stripped-down layout.
 */
export function withReducedMotion<T extends { duration?: number }>(
  spec: T,
  reduced: boolean | null | undefined,
): T {
  if (!reduced) return spec;
  return { ...spec, duration: 0 };
}
