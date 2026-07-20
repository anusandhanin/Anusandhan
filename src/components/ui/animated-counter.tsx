/**
 * Phase 4 — Animated counter.
 *
 * Count-up number that honours `prefers-reduced-motion` (jumps to the
 * final value) and formats via an injectable `format` callback so it
 * works for currency, percentages, streak days, and raw ints alike.
 */

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { MOTION_DURATION } from "@/lib/motion/tokens";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

type Props = {
  value: number;
  /** ms to animate from previous → new value. */
  durationMs?: number;
  /** Optional formatter. Defaults to integer with locale separators. */
  format?: (n: number) => string;
  className?: string;
  /** Overrides for accessibility — value announced to screen readers. */
  ariaLabel?: string;
};

const defaultFormat = (n: number) => Math.round(n).toLocaleString();

export function AnimatedCounter({
  value,
  durationMs = MOTION_DURATION.slower,
  format = defaultFormat,
  className,
  ariaLabel,
}: Props) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduced || durationMs <= 0) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const from = fromRef.current;
    const delta = value - from;
    if (delta === 0) return;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      // easeOutQuint for gentle deceleration
      const eased = 1 - Math.pow(1 - t, 5);
      setDisplay(from + delta * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, durationMs, reduced]);

  return (
    <span
      className={cn("tabular-nums", className)}
      aria-label={ariaLabel ?? format(value)}
      aria-live="polite"
    >
      {format(display)}
    </span>
  );
}
