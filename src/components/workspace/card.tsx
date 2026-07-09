import { memo, useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, TrendingUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────── Shared WorkspaceCard primitive ───────────────
   Reused across Dashboard, Exam Hub, Classroom, Raman, Analytics.
   Handles hover elevation, focus ring, dark-mode tokens, header
   composition (eyebrow + title + action) and optional padding.
   ─────────────────────────────────────────────────────────────── */

type EmptyProps = {
  title: string;
  hint?: string;
  to?: string;
  cta?: string;
};

type CardProps = {
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  footer?: ReactNode;
  className?: string;
  padded?: boolean;
  /** Show a shimmering skeleton in the body when true. */
  loading?: boolean;
  /** Render a shared empty state in the body when provided. */
  empty?: EmptyProps | null;
  children?: ReactNode;
};

export const WorkspaceCard = memo(function WorkspaceCard({
  title, subtitle, eyebrow, icon: Icon, action, footer,
  className, padded = true, loading, empty, children,
}: CardProps) {
  const body = loading
    ? <CardSkeleton />
    : empty
      ? <SmartEmpty {...empty} />
      : children;

  return (
    <section
      className={cn(
        "group relative card-surface card-hover focus-ring flex flex-col",
        className,
      )}
    >
      {(title || eyebrow || action || subtitle) && (
        <header className="flex items-start gap-2 px-4 pt-3.5 pb-2">
          <div className="min-w-0 flex-1">
            {eyebrow ? (
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {Icon ? <Icon className="size-3" aria-hidden /> : null}
                <span className="truncate">{eyebrow}</span>
              </div>
            ) : null}
            {title ? (
              <h3 className="mt-0.5 text-[13px] font-semibold text-foreground truncate">{title}</h3>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{subtitle}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0 flex items-center gap-1">{action}</div> : null}
        </header>
      )}
      <div className={cn("flex-1 min-w-0", padded ? "px-4 pb-4" : "")}>{body}</div>
      {footer ? (
        <div className="border-t border-border/60 px-4 py-2.5 text-[11px] text-muted-foreground">{footer}</div>
      ) : null}
    </section>
  );
});

function CardSkeleton() {
  return (
    <div className="space-y-2" aria-hidden>
      <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
      <div className="h-3 w-full rounded bg-muted animate-pulse" />
      <div className="h-3 w-4/5 rounded bg-muted animate-pulse" />
    </div>
  );
}

/** Consistent 12-col-friendly grid wrapper for cards. */
export function WorkspaceCardGrid({
  className, children,
}: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("grid gap-4 md:gap-5", className)}>{children}</div>
  );
}

/* ─────────────── Animated counter + KPI card ─────────────── */

export function useAnimatedCount(value: number, duration = 700) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf: number;
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return n;
}

type Tint = "brand" | "flame" | "green" | "violet" | "rose" | "sky";
const TINT: Record<Tint, string> = {
  brand: "text-brand bg-brand-soft",
  flame: "text-amber-600 dark:text-amber-300 bg-amber-100/70 dark:bg-amber-900/30",
  green: "text-emerald-600 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/30",
  violet: "text-violet-600 dark:text-violet-300 bg-violet-100/70 dark:bg-violet-900/30",
  rose: "text-rose-600 dark:text-rose-300 bg-rose-100/70 dark:bg-rose-900/30",
  sky: "text-sky-600 dark:text-sky-300 bg-sky-100/70 dark:bg-sky-900/30",
};

export const KpiCard = memo(function KpiCard({
  label, value, suffix, icon: Icon, trend, tint = "brand", tooltip,
}: {
  label: string; value: number; suffix?: string; icon: LucideIcon;
  trend?: number; tint?: Tint; tooltip?: string;
}) {
  const n = useAnimatedCount(value);
  return (
    <div
      title={tooltip}
      className="group relative overflow-hidden card-surface card-hover focus-ring p-3.5"
    >
      <div className="flex items-center gap-2">
        <div className={cn("grid size-8 place-items-center rounded-xl", TINT[tint])}>
          <Icon className="size-4" aria-hidden />
        </div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">
          {label}
        </div>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="font-heading text-2xl font-bold tabular-nums text-foreground">{n}</span>
        {suffix ? <span className="text-xs font-semibold text-muted-foreground">{suffix}</span> : null}
      </div>
      {typeof trend === "number" ? (
        <div className={cn(
          "mt-1 inline-flex items-center gap-0.5 text-[10px] font-semibold",
          trend >= 0 ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300",
        )}>
          <TrendingUp className={cn("size-3", trend < 0 && "rotate-180")} aria-hidden />
          {trend >= 0 ? "+" : ""}{trend}%
        </div>
      ) : null}
      <div className="pointer-events-none absolute -bottom-2 -right-2 h-10 w-24 opacity-30 group-hover:opacity-60 transition-opacity">
        <MiniSpark seed={value} />
      </div>
    </div>
  );
});

function MiniSpark({ seed }: { seed: number }) {
  const pts = Array.from({ length: 12 }, (_, i) => {
    const y = 20 - ((Math.sin(i * 0.9 + (seed % 7)) + 1) / 2) * 16;
    return `${i * 8},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 96 24" className="h-full w-full">
      <polyline fill="none" stroke="currentColor" strokeWidth="1.4" points={pts} className="text-brand" />
    </svg>
  );
}

/* ─────────────── SmartEmpty ─────────────── */

export function SmartEmpty({
  title, hint, to, cta,
}: { title: string; hint?: string; to?: string; cta?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 px-3 py-4 text-center">
      <div className="text-[12px] font-semibold text-foreground">{title}</div>
      {hint ? <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p> : null}
      {to && cta ? (
        <Link
          to={to}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline"
        >
          {cta} <ArrowRight className="size-3" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

/* ─────────────── Progress ring ─────────────── */

export function ProgressRing({
  value, size = 72, stroke = 8, label, sublabel,
}: { value: number; size?: number; stroke?: number; label?: string; sublabel?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const target = (clamped / 100) * c;
  const [dash, setDash] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setDash(target));
    return () => cancelAnimationFrame(id);
  }, [target]);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="stroke-muted" fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke}
          className="stroke-brand transition-[stroke-dasharray] duration-700 ease-out"
          fill="none" strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-heading text-base font-bold tabular-nums text-foreground">{label ?? `${Math.round(clamped)}%`}</div>
          {sublabel ? <div className="text-[9px] uppercase tracking-widest text-muted-foreground">{sublabel}</div> : null}
        </div>
      </div>
    </div>
  );
}
