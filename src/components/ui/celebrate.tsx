/**
 * Polish pass — delight primitives.
 *
 * A subtle, reduced-motion-aware completion burst. Use for meaningful
 * milestones (streak, mastery, mock completion) — never for routine
 * saves. Composes the shared motion tokens so timing stays consistent.
 */

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useReducedMotion } from "@/lib/motion";

type Props = {
  show: boolean;
  message?: ReactNode;
  /** Auto-dismiss after N ms. 0 keeps the burst visible until `show` flips. */
  durationMs?: number;
  onDone?: () => void;
};

/**
 * Overlay burst — 12 soft particles + optional message chip. Renders
 * fixed-centered above content. Fully collapses to a static chip when
 * `prefers-reduced-motion` is on.
 */
export function CelebrationBurst({ show, message, durationMs = 1600, onDone }: Props) {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(show);

  useEffect(() => setVisible(show), [show]);

  useEffect(() => {
    if (!visible || !durationMs) return;
    const id = window.setTimeout(() => {
      setVisible(false);
      onDone?.();
    }, durationMs);
    return () => window.clearTimeout(id);
  }, [visible, durationMs, onDone]);

  const particles = useMemo(
    () =>
      Array.from({ length: 12 }).map((_, i) => ({
        id: i,
        angle: (i / 12) * Math.PI * 2,
        distance: 60 + (i % 3) * 14,
      })),
    [],
  );

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-live="polite"
          role="status"
          className="pointer-events-none fixed inset-0 z-[100] grid place-items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div className="relative">
            {!reduced &&
              particles.map((p) => (
                <motion.span
                  key={p.id}
                  aria-hidden
                  className="absolute left-1/2 top-1/2 size-1.5 rounded-full bg-brand"
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
                  animate={{
                    x: Math.cos(p.angle) * p.distance,
                    y: Math.sin(p.angle) * p.distance,
                    opacity: 0,
                    scale: 1,
                  }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
              ))}
            <motion.div
              initial={reduced ? false : { scale: 0.9, y: 6 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className="inline-flex items-center gap-2 rounded-full bg-card/95 backdrop-blur px-4 h-11 shadow-[var(--shadow-card-hover)] border border-border"
            >
              <Sparkles className="size-4 text-brand" aria-hidden />
              <span className="text-sm font-heading font-bold">
                {message ?? "Nicely done"}
              </span>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
