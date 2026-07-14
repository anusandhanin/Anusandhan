/**
 * Classroom V4 — Unified motion language.
 *
 * A single, tiny motion vocabulary shared by every Classroom surface so
 * transitions feel like they belong to the same product. Purely additive
 * — components opt in by reading these tokens or classNames.
 */

export const CLASSROOM_EASING = {
  standard: "cubic-bezier(0.16, 1, 0.3, 1)",
  emphasized: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  gentle: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

export const CLASSROOM_DURATION = {
  micro: 200,
  base: 280,
  transition: 480,
  ambient: 6000,
} as const;

/** Shared className presets — resolved in src/styles.css via motion-fx-* utilities. */
export const CLASSROOM_MOTION_CLASS = {
  rise: "motion-fx-rise",
  fade: "motion-fx-fade",
  pop: "motion-fx-pop",
} as const;

export type DayPart = "morning" | "afternoon" | "evening" | "night";

export function currentDayPart(now: Date = new Date()): DayPart {
  const h = now.getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 22) return "evening";
  return "night";
}
