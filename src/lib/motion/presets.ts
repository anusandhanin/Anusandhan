/**
 * Phase 4 — Motion presets.
 *
 * Framer-motion variants + transition objects that pull from the shared
 * MOTION_DURATION / MOTION_EASING tokens. Import these instead of writing
 * ad-hoc `initial`/`animate` props so every surface breathes the same way.
 *
 * All presets are static objects — safe to consume without extra memoization.
 * Reduced-motion collapse happens per-render via `useMotionPreset`.
 */

import type { Transition, Variants } from "framer-motion";
import { MOTION_DURATION, MOTION_EASING, MOTION_STAGGER } from "./tokens";

const s = (ms: number) => ms / 1000;

const easeStandard = [0.2, 0, 0, 1] as const;
const easeEmphasized = [0.3, 0, 0, 1] as const;
const easeCalm = [0.16, 1, 0.3, 1] as const;

/** Named transitions — pair with any variants below. */
export const TRANSITIONS = {
  fast: { duration: s(MOTION_DURATION.fast), ease: easeStandard },
  base: { duration: s(MOTION_DURATION.base), ease: easeStandard },
  slow: { duration: s(MOTION_DURATION.slow), ease: easeCalm },
  slower: { duration: s(MOTION_DURATION.slower), ease: easeCalm },
  emphasized: { duration: s(MOTION_DURATION.base), ease: easeEmphasized },
  spring: { type: "spring", stiffness: 260, damping: 24, mass: 0.9 },
} as const satisfies Record<string, Transition>;

// --- Element-level variants ---------------------------------------------------

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: TRANSITIONS.base },
  exit: { opacity: 0, transition: TRANSITIONS.fast },
};

export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: TRANSITIONS.base },
  exit: { opacity: 0, y: 4, transition: TRANSITIONS.fast },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: TRANSITIONS.base },
  exit: { opacity: 0, scale: 0.98, transition: TRANSITIONS.fast },
};

/** Parent list — stagger children reveals. */
export function staggerParent(step: keyof typeof MOTION_STAGGER = "base"): Variants {
  return {
    hidden: {},
    show: {
      transition: {
        staggerChildren: MOTION_STAGGER[step] / 1000,
        delayChildren: 0.02,
      },
    },
    exit: {
      transition: {
        staggerChildren: MOTION_STAGGER.tight / 1000,
        staggerDirection: -1,
      },
    },
  };
}

// --- Composite chrome variants -----------------------------------------------

/** Route-level page transition. Used by RouteFade. */
export const pageEnter: Variants = {
  hidden: { opacity: 0, y: 4 },
  show: { opacity: 1, y: 0, transition: TRANSITIONS.slow },
  exit: { opacity: 0, transition: TRANSITIONS.fast },
};

/** Card hover lift. Apply via `whileHover="hover"` on a motion.div. */
export const cardHover: Variants = {
  rest: { y: 0, boxShadow: "var(--shadow-card)", transition: TRANSITIONS.base },
  hover: { y: -2, boxShadow: "var(--shadow-card-hover)", transition: TRANSITIONS.base },
};

export const modalEnter: Variants = {
  hidden: { opacity: 0, scale: 0.98, y: 8 },
  show: { opacity: 1, scale: 1, y: 0, transition: TRANSITIONS.emphasized },
  exit: { opacity: 0, scale: 0.98, y: 4, transition: TRANSITIONS.fast },
};

export const drawerEnter: Variants = {
  hidden: { x: "100%" },
  show: { x: 0, transition: TRANSITIONS.slow },
  exit: { x: "100%", transition: TRANSITIONS.base },
};

export const dropdownEnter: Variants = {
  hidden: { opacity: 0, y: -4, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: TRANSITIONS.fast },
  exit: { opacity: 0, y: -4, scale: 0.98, transition: TRANSITIONS.fast },
};

export const tooltipEnter: Variants = {
  hidden: { opacity: 0, y: 2, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: TRANSITIONS.fast },
  exit: { opacity: 0, transition: TRANSITIONS.fast },
};

export const easings = { standard: easeStandard, emphasized: easeEmphasized, calm: easeCalm };

// Re-export tokens so consumers only import from `@/lib/motion`.
export { MOTION_DURATION, MOTION_EASING, MOTION_STAGGER } from "./tokens";
