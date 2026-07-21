/**
 * Polish pass — mount / scroll reveal wrapper.
 *
 * Thin wrapper around the shared `fadeInUp` variant that respects
 * `prefers-reduced-motion` and viewport visibility. Prefer this over
 * ad-hoc `initial`/`animate` props so reveals feel consistent across
 * every route.
 */

import { motion, type HTMLMotionProps } from "framer-motion";
import { forwardRef, type ReactNode } from "react";

import { fadeInUp } from "@/lib/motion/presets";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type Props = HTMLMotionProps<"div"> & {
  children: ReactNode;
  /** Delay in ms — bounded to prevent absurd values. */
  delay?: number;
  /** When true (default) the element reveals only when it enters the viewport. */
  onView?: boolean;
};

export const Reveal = forwardRef<HTMLDivElement, Props>(function Reveal(
  { children, delay = 0, onView = true, transition, ...rest },
  ref,
) {
  const reduced = useReducedMotion();
  if (reduced) {
    return (
      <div ref={ref} {...(rest as React.HTMLAttributes<HTMLDivElement>)}>
        {children}
      </div>
    );
  }
  const clampedDelay = Math.max(0, Math.min(delay, 600)) / 1000;
  return (
    <motion.div
      ref={ref}
      variants={fadeInUp}
      initial="hidden"
      {...(onView
        ? { whileInView: "show", viewport: { once: true, margin: "-40px" } }
        : { animate: "show" })}
      transition={{ ...(transition ?? {}), delay: clampedDelay }}
      {...rest}
    >
      {children}
    </motion.div>
  );
});
