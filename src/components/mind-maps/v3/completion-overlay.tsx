/**
 * Mind Maps V3 — completion animation.
 *
 * Full-canvas overlay that plays once when a generation (or a co-pilot
 * branch regen) finishes. Warm white, subtle confetti, respects
 * `prefers-reduced-motion` (falls back to a plain fade).
 */
import * as React from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Sparkles, CheckCircle2 } from "lucide-react";

export function CompletionOverlay({
  open, onDone, title = "Knowledge Map Complete", subtitle = "Every branch, connected.",
  durationMs = 1600,
}: {
  open: boolean;
  onDone: () => void;
  title?: string;
  subtitle?: string;
  durationMs?: number;
}) {
  const reduce = useReducedMotion();

  React.useEffect(() => {
    if (!open) return;
    const t = setTimeout(onDone, durationMs);
    return () => clearTimeout(t);
  }, [open, durationMs, onDone]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-gradient-to-b from-[#faf7f1]/0 via-[#faf7f1]/85 to-[#faf7f1]/0 dark:from-slate-950/0 dark:via-slate-950/85 dark:to-slate-950/0"
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 8 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 22 }}
            className="flex flex-col items-center gap-3 rounded-3xl border border-black/[0.06] bg-white/90 px-8 py-6 text-center shadow-[0_2px_4px_rgba(15,23,42,.05),0_28px_60px_-24px_rgba(15,23,42,.28)] backdrop-blur-md dark:border-white/[0.06] dark:bg-slate-900/85"
          >
            <div className="relative">
              <div className="grid size-14 place-items-center rounded-2xl bg-emerald-500/12 text-emerald-600">
                <CheckCircle2 className="size-7" aria-hidden />
              </div>
              {!reduce ? (
                <motion.div
                  aria-hidden
                  initial={{ opacity: 0.6, scale: 1 }}
                  animate={{ opacity: 0, scale: 1.6 }}
                  transition={{ duration: 1.1, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-emerald-400/40"
                />
              ) : null}
            </div>
            <div>
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300">
                <Sparkles className="size-3" aria-hidden />
                Complete
              </div>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                {title}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
            </div>
          </motion.div>

          {!reduce ? <Confetti /> : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Tiny, tasteful confetti — 18 particles, warm palette, no purple. */
function Confetti() {
  const N = 18;
  const colors = ["#10b981", "#f59e0b", "#f97316", "#3b82f6", "#14b8a6"];
  const particles = React.useMemo(
    () => Array.from({ length: N }).map((_, i) => ({
      id: i,
      dx: (Math.random() - 0.5) * 320,
      dy: -80 - Math.random() * 220,
      rot: Math.random() * 360,
      size: 4 + Math.random() * 6,
      color: colors[i % colors.length],
      delay: Math.random() * 0.15,
    })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="relative">
        {particles.map((p) => (
          <motion.span
            key={p.id}
            initial={{ opacity: 0, x: 0, y: 0, rotate: 0 }}
            animate={{ opacity: [0, 1, 0], x: p.dx, y: p.dy, rotate: p.rot }}
            transition={{ duration: 1.2, delay: p.delay, ease: "easeOut" }}
            style={{ background: p.color, width: p.size, height: p.size }}
            className="absolute left-0 top-0 block rounded-[2px]"
          />
        ))}
      </div>
    </div>
  );
}
