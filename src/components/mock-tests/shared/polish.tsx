/**
 * Mock Test — Shared Polish Kit
 *
 * A tiny primitive layer that unifies the design language across the
 * Mock Test experience (Dashboard → Studio → Player → Result → Review).
 *
 * Warm white surfaces · rounded cards · soft shadows · premium typography
 * · no purple · subtle accent colors · reduced-motion aware.
 *
 * Intentionally dependency-free (no shadcn imports) so it drops in
 * anywhere without pulling extra styles.
 */
import * as React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";

/* ============================== tokens ============================== */

export const MOCK_TOKENS = {
  // Surface + edges
  surface:      "bg-[#faf7f1] dark:bg-slate-950",
  card:         "bg-white/90 dark:bg-slate-900/70 rounded-3xl border border-black/[0.04] dark:border-white/[0.06] shadow-[0_1px_2px_rgba(15,23,42,.04),0_8px_24px_-12px_rgba(15,23,42,.10)]",
  cardHover:    "transition-shadow duration-300 hover:shadow-[0_2px_4px_rgba(15,23,42,.05),0_16px_40px_-16px_rgba(15,23,42,.14)]",
  divider:      "border-black/[0.06] dark:border-white/[0.08]",
  // Rhythm
  section:      "space-y-8 md:space-y-10",
  gutter:       "px-4 sm:px-6",
  // Focus
  focusRing:    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/40 dark:focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf7f1] dark:focus-visible:ring-offset-slate-950",
} as const;

/* ============================== motion ============================== */

export const MOCK_SPRING = { type: "spring", stiffness: 260, damping: 30, mass: 0.9 } as const;
export const MOCK_EASE   = [0.22, 0.61, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 8 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.35, ease: MOCK_EASE } },
};

export const stagger: Variants = {
  hidden: {},
  show:   { transition: { staggerChildren: 0.05, delayChildren: 0.02 } },
};

/** Wrap a section in a reduced-motion aware fade-up entrance. */
export function Reveal({
  children, delay = 0, className,
}: { children: React.ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      variants={fadeUp}
      transition={{ delay, duration: 0.35, ease: MOCK_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ============================== section header ============================== */

export function SectionHeader({
  eyebrow, title, subtitle, action, className = "",
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={
        "grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:flex sm:items-end sm:justify-between " +
        className
      }
    >
      <div className="min-w-0">
        {eyebrow ? (
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            {eyebrow}
          </div>
        ) : null}
        <h2 className="truncate text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-50">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

/* ============================== skeletons ============================== */

/** Warm-white shimmer that matches the mock-test surface. */
export function Shimmer({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={
        "relative overflow-hidden rounded-2xl bg-slate-100/70 dark:bg-slate-800/50 " +
        className
      }
    >
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.8s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/70 to-transparent dark:via-white/[0.06]" />
      <style>{`@keyframes shimmer { 100% { transform: translateX(100%); } }`}</style>
    </div>
  );
}

export function CardSkeleton({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  return (
    <div className={`${MOCK_TOKENS.card} p-5 ${className}`} role="status" aria-label="Loading">
      <Shimmer className="h-4 w-1/3" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: lines }).map((_, i) => (
          <Shimmer key={i} className={`h-3 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
        ))}
      </div>
    </div>
  );
}

export function StatSkeleton() {
  return (
    <div className={`${MOCK_TOKENS.card} p-4`} aria-hidden>
      <Shimmer className="h-3 w-16" />
      <Shimmer className="mt-3 h-8 w-24" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className={MOCK_TOKENS.section} role="status" aria-label="Loading mock test dashboard">
      <CardSkeleton lines={4} className="h-40" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatSkeleton /><StatSkeleton /><StatSkeleton /><StatSkeleton />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <CardSkeleton lines={4} /><CardSkeleton lines={3} />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

/* ============================== empty state ============================== */

export function EmptyState({
  icon: Icon, title, description, action, className = "",
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={
        `${MOCK_TOKENS.card} flex flex-col items-center justify-center px-6 py-14 text-center ` +
        className
      }
      role="status"
    >
      {Icon ? (
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-slate-100/80 text-slate-500 dark:bg-slate-800/70 dark:text-slate-300">
          <Icon className="size-6" />
        </div>
      ) : null}
      <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-50">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* ============================== keyboard hint ============================== */

/** Minimal, consistent keyboard-shortcut chip. */
export function Kbd({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={
        "inline-flex min-w-[1.5rem] items-center justify-center rounded-md border border-black/10 bg-white px-1.5 py-0.5 " +
        "font-mono text-[11px] font-medium text-slate-700 shadow-[0_1px_0_rgba(15,23,42,.08)] " +
        "dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 " + className
      }
    >
      {children}
    </kbd>
  );
}

export function KbdHint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
      <span className="inline-flex items-center gap-1">
        {keys.map((k, i) => (
          <React.Fragment key={i}>
            <Kbd>{k}</Kbd>
            {i < keys.length - 1 ? <span className="text-slate-400">+</span> : null}
          </React.Fragment>
        ))}
      </span>
      <span>{label}</span>
    </span>
  );
}

/* ============================== a11y helper ============================== */

/** Visually hidden text for screen readers. */
export function SrOnly({ children }: { children: React.ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
