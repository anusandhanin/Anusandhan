/**
 * Phase F — Motion System
 *
 * Additive, tiny, reduced-motion aware. Consumers use either the
 * className presets (rendered via the `motion-fx-*` utilities in
 * src/styles.css) or the `useMotionPreset` hook for inline styles.
 */
import type { CSSProperties } from "react";
import { useReducedMotion } from "./motion";

export const TRANSITIONS = {
  durFast: 150,
  durBase: 200,
  durSlow: 260,
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
  easeSpring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
} as const;

export type MotionPresetName = "fade" | "rise" | "pop" | "overlay";

const CLASSES: Record<MotionPresetName, string> = {
  fade: "motion-fx-fade",
  rise: "motion-fx-rise",
  pop: "motion-fx-pop",
  overlay: "motion-fx-fade",
};

export const fx: Record<MotionPresetName, { className: string }> = {
  fade: { className: CLASSES.fade },
  rise: { className: CLASSES.rise },
  pop: { className: CLASSES.pop },
  overlay: { className: CLASSES.overlay },
};

/**
 * Returns a className that resolves to the preset animation, or an
 * empty string when the user prefers reduced motion.
 */
export function useMotionPreset(name: MotionPresetName): {
  className: string;
  style: CSSProperties;
} {
  const reduced = useReducedMotion();
  return {
    className: reduced ? "" : CLASSES[name],
    style: reduced ? { animation: "none" } : {},
  };
}
