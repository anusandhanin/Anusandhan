/**
 * Admin UI primitives — the single source of truth for every admin surface.
 *
 * Rules:
 *  - Every admin page composes from these building blocks.
 *  - Never render a raw "Loading…", "Forbidden", or "No data" string.
 *  - Every loading state is a skeleton; every error is a StateCard; every
 *    empty view explains why it's empty and what to do next.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Clock,
  Inbox,
  KeyRound,
  PlugZap,
  RefreshCw,
  ShieldAlert,
  Wifi,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Layout primitives ──────────────────────────────────────────────────────

export function HeroSummary({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Optional inline KPI row rendered under the description. */
  children?: ReactNode;
}) {
  return (
    <section className="mb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {eyebrow}
            </div>
          )}
          <h1 className="text-xl font-semibold tracking-tight md:text-2xl">{title}</h1>
          {description && (
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-md border border-border/60 bg-background", className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold tracking-tight">{title}</h2>}
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
          </div>
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

// ─── KPI cards ──────────────────────────────────────────────────────────────

export type KpiTone = "neutral" | "ok" | "warn" | "err";

const toneCls: Record<KpiTone, string> = {
  neutral: "text-foreground",
  ok: "text-emerald-600 dark:text-emerald-400",
  warn: "text-amber-600 dark:text-amber-400",
  err: "text-red-600 dark:text-red-400",
};

export function KpiCard({
  label,
  value,
  hint,
  tone = "neutral",
  icon,
  to,
  loading,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: KpiTone;
  icon?: ReactNode;
  to?: string;
  loading?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-[11px] font-medium uppercase tracking-wider">{label}</span>
        {icon && <span className={cn("opacity-70", toneCls[tone])}>{icon}</span>}
      </div>
      {loading ? (
        <div className="mt-2 h-7 w-20 animate-pulse rounded bg-muted" />
      ) : (
        <div
          className={cn(
            "mt-1.5 text-2xl font-semibold tracking-tight tabular-nums",
            toneCls[tone],
          )}
        >
          {value}
        </div>
      )}
      {loading ? (
        <div className="mt-1.5 h-3 w-24 animate-pulse rounded bg-muted/70" />
      ) : (
        hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>
      )}
    </>
  );

  const cls =
    "group rounded-md border border-border/60 bg-background p-4 transition-colors";
  if (to && !loading) {
    return (
      <Link to={to as never} className={cn(cls, "hover:border-border hover:bg-muted/30")}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{children}</div>;
}

// ─── Skeletons ──────────────────────────────────────────────────────────────

export function KpiSkeletonRow({ count = 4 }: { count?: number }) {
  return (
    <KpiGrid>
      {Array.from({ length: count }).map((_, i) => (
        <KpiCard key={i} label="Loading" value="" loading />
      ))}
    </KpiGrid>
  );
}

export function TableSkeleton({
  rows = 6,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="w-full overflow-hidden rounded-md border border-border/60 bg-background">
      <div className="border-b border-border/60 bg-muted/30 px-4 py-3">
        <div className="h-3 w-24 animate-pulse rounded bg-muted" />
      </div>
      <div className="divide-y divide-border/40">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 px-4 py-3">
            {Array.from({ length: columns }).map((_, c) => (
              <div
                key={c}
                className="h-3 flex-1 animate-pulse rounded bg-muted/70"
                style={{ maxWidth: `${40 + ((c * 17) % 40)}%` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartSkeleton({ height = 180 }: { height?: number }) {
  return (
    <div
      className="relative w-full overflow-hidden rounded-md border border-border/60 bg-background p-4"
      style={{ height }}
    >
      <div className="mb-3 h-3 w-32 animate-pulse rounded bg-muted" />
      <div className="flex h-[calc(100%-1.75rem)] items-end gap-1.5">
        {Array.from({ length: 24 }).map((_, i) => (
          <div
            key={i}
            className="flex-1 animate-pulse rounded-sm bg-muted/70"
            style={{ height: `${20 + ((i * 37) % 70)}%` }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── State cards (error / empty / access denied) ────────────────────────────

type StateTone = "info" | "warn" | "err" | "muted";
const stateIconCls: Record<StateTone, string> = {
  info: "text-foreground",
  warn: "text-amber-600 dark:text-amber-400",
  err: "text-red-600 dark:text-red-400",
  muted: "text-muted-foreground",
};

export function StateCard({
  icon,
  tone = "muted",
  title,
  description,
  primaryAction,
  secondaryAction,
  diagnostics,
  className,
}: {
  icon?: ReactNode;
  tone?: StateTone;
  title: string;
  description?: ReactNode;
  primaryAction?: { label: string; onClick?: () => void; to?: string };
  secondaryAction?: { label: string; onClick?: () => void; to?: string };
  /** A stable, human-readable diagnostic (endpoint, code) — never a raw stack. */
  diagnostics?: string;
  className?: string;
}) {
  const renderAction = (
    a: { label: string; onClick?: () => void; to?: string } | undefined,
    variant: "primary" | "secondary",
  ) => {
    if (!a) return null;
    const cls =
      variant === "primary"
        ? "inline-flex h-9 items-center gap-2 rounded-md bg-foreground px-3 text-sm font-medium text-background hover:bg-foreground/90"
        : "inline-flex h-9 items-center gap-2 rounded-md border border-border/60 bg-background px-3 text-sm hover:bg-muted";
    if (a.to) {
      return (
        <Link to={a.to as never} className={cls}>
          {a.label}
          {variant === "primary" && <ArrowUpRight className="size-3.5" />}
        </Link>
      );
    }
    return (
      <button type="button" onClick={a.onClick} className={cls}>
        {variant === "primary" ? <RefreshCw className="size-3.5" /> : null}
        {a.label}
      </button>
    );
  };

  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-md border border-dashed border-border/70 bg-background px-6 py-10 text-center",
        className,
      )}
    >
      <div
        className={cn(
          "grid size-10 place-items-center rounded-full bg-muted/60",
          stateIconCls[tone],
        )}
      >
        {icon ?? <AlertTriangle className="size-5" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold tracking-tight">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      )}
      {(primaryAction || secondaryAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {renderAction(primaryAction, "primary")}
          {renderAction(secondaryAction, "secondary")}
        </div>
      )}
      {diagnostics && (
        <code className="mt-4 rounded bg-muted/60 px-2 py-1 font-mono text-[11px] text-muted-foreground">
          {diagnostics}
        </code>
      )}
    </div>
  );
}

export function EmptyState(props: {
  title: string;
  description?: ReactNode;
  primaryAction?: { label: string; onClick?: () => void; to?: string };
  secondaryAction?: { label: string; onClick?: () => void; to?: string };
  icon?: ReactNode;
}) {
  return <StateCard {...props} tone="muted" icon={props.icon ?? <Inbox className="size-5" />} />;
}

export function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this section. This is usually temporary.",
  onRetry,
  diagnostics,
}: {
  title?: string;
  description?: ReactNode;
  onRetry?: () => void;
  diagnostics?: string;
}) {
  return (
    <StateCard
      tone="err"
      icon={<AlertTriangle className="size-5" />}
      title={title}
      description={description}
      primaryAction={onRetry ? { label: "Retry", onClick: onRetry } : undefined}
      secondaryAction={{ label: "View diagnostics", to: "/admin/platform/diagnostics" }}
      diagnostics={diagnostics}
    />
  );
}

export function AccessDenied({
  required = "admin",
  message,
}: {
  required?: string;
  message?: string;
}) {
  return (
    <StateCard
      tone="warn"
      icon={<ShieldAlert className="size-5" />}
      title="You don't have access to this section"
      description={
        message ??
        `This area requires the ${required} role. If you should have access, ask a Super Admin to grant it in Users → Roles.`
      }
      primaryAction={{ label: "Back to Dashboard", to: "/admin" }}
      secondaryAction={{ label: "Request access", to: "/admin/users/roles" }}
    />
  );
}

export function ComingSoonInline({
  title = "Coming soon",
  description = "This surface is planned but not yet available.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <StateCard
      tone="info"
      icon={<Wrench className="size-5" />}
      title={title}
      description={description}
      primaryAction={{ label: "Back to Dashboard", to: "/admin" }}
    />
  );
}

// ─── Status chips ───────────────────────────────────────────────────────────

export type StatusTone = "ok" | "warn" | "err" | "muted" | "info";

const chipCls: Record<StatusTone, string> = {
  ok: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20",
  warn: "bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-amber-500/20",
  err: "bg-red-500/10 text-red-700 dark:text-red-300 ring-red-500/20",
  muted: "bg-muted text-muted-foreground ring-border/60",
  info: "bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-sky-500/20",
};

export function StatusChip({
  tone = "muted",
  children,
}: {
  tone?: StatusTone;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        chipCls[tone],
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          tone === "ok" && "bg-emerald-500",
          tone === "warn" && "bg-amber-500",
          tone === "err" && "bg-red-500",
          tone === "muted" && "bg-muted-foreground/50",
          tone === "info" && "bg-sky-500",
        )}
      />
      {children}
    </span>
  );
}

// ─── Section header (breadcrumb-lite) ───────────────────────────────────────

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}

// Re-export a marker icon for callers that want a "no permission" icon.
export const AccessIcon = Ban;

// ─── Micro-interactions ─────────────────────────────────────────────────────

/**
 * Count-up animation for KPI values. Uses requestAnimationFrame; respects
 * prefers-reduced-motion by snapping to the final value. Never renders raw
 * NaN — falls back to em-dash while `value` is undefined.
 */
export function CountUp({
  value,
  duration = 700,
  format = (n) => n.toLocaleString(),
  className,
}: {
  value: number | undefined | null;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState<number | null>(
    value == null ? null : value,
  );
  const fromRef = useRef(0);

  useEffect(() => {
    if (value == null) {
      setDisplay(null);
      return;
    }
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setDisplay(value);
      return;
    }
    const from = fromRef.current;
    const to = value;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (to - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  if (display == null) return <span className={className}>—</span>;
  return (
    <span className={cn("tabular-nums", className)}>{format(Math.round(display))}</span>
  );
}

/** Pulsing "live" dot for headers of streaming panels. */
export function LiveDot({ label = "Live" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
      </span>
      {label}
    </span>
  );
}

/**
 * Inline sparkline — pure SVG, no chart lib. Renders even when `data` has
 * one point (flat line) so it never "breaks" during the first tick of a
 * new stream.
 */
export function MiniSparkline({
  data,
  height = 32,
  className,
  tone = "neutral",
}: {
  data: number[];
  height?: number;
  className?: string;
  tone?: KpiTone;
}) {
  const w = 100; // viewBox width; scales with parent
  const pts = data.length ? data : [0, 0];
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = max - min || 1;
  const step = pts.length > 1 ? w / (pts.length - 1) : w;
  const path = pts
    .map((v, i) => {
      const x = i * step;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const stroke =
    tone === "err"
      ? "stroke-red-500"
      : tone === "warn"
        ? "stroke-amber-500"
        : tone === "ok"
          ? "stroke-emerald-500"
          : "stroke-foreground/70";
  return (
    <svg
      viewBox={`0 0 ${w} ${height}`}
      preserveAspectRatio="none"
      className={cn("h-8 w-full", className)}
      aria-hidden="true"
    >
      <path d={path} fill="none" strokeWidth={1.5} className={stroke} />
    </svg>
  );
}

// ─── Progressive loader wrapper ─────────────────────────────────────────────

/**
 * `AsyncSection` — the canonical "load a piece of the page" wrapper. Every
 * section decides its own skeleton, error copy, and empty message; the
 * user never waits on a sibling section.
 */
export function AsyncSection<T>({
  query,
  skeleton,
  emptyWhen,
  empty,
  errorTitle = "This section is temporarily unavailable",
  errorDescription = "The rest of the page is still live. Retry when ready.",
  diagnostics,
  children,
}: {
  query: {
    data: T | undefined;
    isLoading: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
  skeleton: ReactNode;
  emptyWhen?: (data: T) => boolean;
  empty?: ReactNode;
  errorTitle?: string;
  errorDescription?: ReactNode;
  diagnostics?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.isLoading || query.data === undefined)
    return <>{skeleton}</>;
  if (query.isError)
    return (
      <ErrorState
        title={errorTitle}
        description={errorDescription}
        onRetry={() => query.refetch()}
        diagnostics={diagnostics}
      />
    );
  if (empty && emptyWhen?.(query.data)) return <>{empty}</>;
  return <>{children(query.data)}</>;
}

// ─── Extended error variants ────────────────────────────────────────────────

/**
 * Preset error surfaces. Every backend/runtime failure that an admin might
 * see MUST render through one of these — never a raw stack, HTTP code, or
 * "Failed" string.
 */
export const ErrorPresets = {
  unavailable: (opts: { retry?: () => void; diagnostics?: string; endpoint?: string }) => (
    <StateCard
      tone="err"
      icon={<AlertTriangle className="size-5" />}
      title="Service temporarily unavailable"
      description={
        opts.endpoint
          ? `The ${opts.endpoint} endpoint didn't respond. This is usually transient.`
          : "This service didn't respond. It's usually transient."
      }
      primaryAction={opts.retry ? { label: "Retry", onClick: opts.retry } : undefined}
      secondaryAction={{ label: "View diagnostics", to: "/admin/platform/diagnostics" }}
      diagnostics={opts.diagnostics ?? opts.endpoint}
    />
  ),
  authExpired: (opts: { signInTo?: string }) => (
    <StateCard
      tone="warn"
      icon={<KeyRound className="size-5" />}
      title="Your session expired"
      description="For security, admin sessions expire after inactivity. Sign in again to continue."
      primaryAction={{ label: "Sign in", to: opts.signInTo ?? "/auth" }}
    />
  ),
  missingPermission: (opts: { required?: string }) => (
    <AccessDenied required={opts.required ?? "admin"} />
  ),
  serviceOffline: (opts: { service: string; retry?: () => void; diagnostics?: string }) => (
    <StateCard
      tone="err"
      icon={<Wifi className="size-5" />}
      title={`${opts.service} is offline`}
      description="We couldn't reach this service. Runtime and worker logs may have more detail."
      primaryAction={opts.retry ? { label: "Retry", onClick: opts.retry } : undefined}
      secondaryAction={{ label: "Open Platform → Health", to: "/admin/platform/health" }}
      diagnostics={opts.diagnostics}
    />
  ),
  notInstalled: (opts: { feature: string; docsTo?: string }) => (
    <StateCard
      tone="info"
      icon={<PlugZap className="size-5" />}
      title={`${opts.feature} isn't installed yet`}
      description="This capability exists but hasn't been enabled for your workspace."
      primaryAction={opts.docsTo ? { label: "Enable", to: opts.docsTo } : undefined}
      secondaryAction={{ label: "Open Platform → Health", to: "/admin/platform/health" }}
    />
  ),
  configMissing: (opts: { key: string; docsTo?: string }) => (
    <StateCard
      tone="warn"
      icon={<Wrench className="size-5" />}
      title="Configuration missing"
      description={`Set ${opts.key} to enable this section. Once saved, retry.`}
      primaryAction={opts.docsTo ? { label: "Open settings", to: opts.docsTo } : undefined}
      diagnostics={opts.key}
    />
  ),
  timeout: (opts: { retry?: () => void; diagnostics?: string }) => (
    <StateCard
      tone="warn"
      icon={<Clock className="size-5" />}
      title="Request timed out"
      description="The server took too long to respond. This can happen under load — try again."
      primaryAction={opts.retry ? { label: "Retry", onClick: opts.retry } : undefined}
      secondaryAction={{ label: "View diagnostics", to: "/admin/platform/diagnostics" }}
      diagnostics={opts.diagnostics}
    />
  ),
};

// ─── Operations command-center primitives ───────────────────────────────────

export type HealthStatus =
  | "healthy"
  | "warning"
  | "critical"
  | "offline"
  | "not_configured";

const healthCls: Record<HealthStatus, { dot: string; label: string; text: string }> = {
  healthy: {
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
    label: "Healthy",
  },
  warning: {
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-300",
    label: "Warning",
  },
  critical: {
    dot: "bg-red-500",
    text: "text-red-700 dark:text-red-300",
    label: "Critical",
  },
  offline: {
    dot: "bg-red-500",
    text: "text-red-700 dark:text-red-300",
    label: "Offline",
  },
  not_configured: {
    dot: "bg-muted-foreground/40",
    text: "text-muted-foreground",
    label: "Idle",
  },
};

/**
 * Compact health card used in the "Platform snapshot" grid. Renders a status
 * dot, label, and optional hint. Clickable when `to` is provided.
 */
export function HealthCard({
  label,
  status,
  hint,
  to,
}: {
  label: string;
  status: HealthStatus;
  hint?: string;
  to?: string;
}) {
  const s = healthCls[status];
  const body = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium tracking-tight">{label}</span>
        <span className="relative flex size-2">
          {status === "healthy" && (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          )}
          <span className={cn("relative inline-flex size-2 rounded-full", s.dot)} />
        </span>
      </div>
      <div className={cn("mt-1 text-xs font-medium", s.text)}>{s.label}</div>
      {hint && <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>}
    </>
  );
  const cls =
    "rounded-md border border-border/60 bg-background p-3 transition-all hover:-translate-y-px hover:border-border hover:shadow-sm";
  if (to) {
    return (
      <Link to={to as never} className={cls}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

export type AlertSeverity = "critical" | "warning" | "info" | "ok";

const severityCfg: Record<
  AlertSeverity,
  { ring: string; text: string; dot: string; icon: ReactNode; label: string }
> = {
  critical: {
    ring: "ring-red-500/30 bg-red-500/5",
    text: "text-red-700 dark:text-red-300",
    dot: "bg-red-500",
    icon: <AlertTriangle className="size-3.5" />,
    label: "Critical",
  },
  warning: {
    ring: "ring-amber-500/30 bg-amber-500/5",
    text: "text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    icon: <AlertTriangle className="size-3.5" />,
    label: "Warning",
  },
  info: {
    ring: "ring-sky-500/25 bg-sky-500/5",
    text: "text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
    icon: <AlertTriangle className="size-3.5" />,
    label: "Info",
  },
  ok: {
    ring: "ring-emerald-500/25 bg-emerald-500/5",
    text: "text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    icon: <AlertTriangle className="size-3.5" />,
    label: "OK",
  },
};

/**
 * A single "Needs attention" row. Severity chip, one-line title, quick action.
 * Never renders raw timestamps — always relative ("5 min ago").
 */
export function AttentionRow({
  severity,
  title,
  detail,
  when,
  action,
  to,
}: {
  severity: AlertSeverity;
  title: string;
  detail?: string;
  when?: string;
  action: string;
  to: string;
}) {
  const cfg = severityCfg[severity];
  return (
    <Link
      to={to as never}
      className={cn(
        "group flex items-start gap-3 rounded-md px-3 py-3 ring-1 transition-all hover:-translate-y-px hover:shadow-sm",
        cfg.ring,
      )}
    >
      <span className={cn("mt-1 inline-flex size-2 shrink-0 rounded-full", cfg.dot)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("text-[10px] font-semibold uppercase tracking-wider", cfg.text)}>
            {cfg.label}
          </span>
          {when && (
            <span className="text-[11px] text-muted-foreground">{relative(when)}</span>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm font-medium text-foreground">{title}</p>
        {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
      </div>
      <span className="ml-2 hidden shrink-0 items-center gap-1 self-center rounded-md border border-border/60 bg-background px-2 py-1 text-xs font-medium transition-colors group-hover:bg-muted sm:inline-flex">
        {action}
        <ArrowUpRight className="size-3" />
      </span>
    </Link>
  );
}

function relative(iso: string): string {
  const t = new Date(iso).getTime();
  if (!t) return "";
  const diff = Date.now() - t;
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

/**
 * Insight card — plain-English observation. Trend arrow + tone-tinted title.
 */
export function InsightCard({
  title,
  narrative,
  tone = "neutral",
  trend,
  to,
}: {
  title: string;
  narrative: string;
  tone?: "positive" | "negative" | "neutral";
  trend?: "up" | "down" | "flat";
  to?: string;
}) {
  const toneText =
    tone === "positive"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "negative"
        ? "text-amber-600 dark:text-amber-400"
        : "text-muted-foreground";
  const arrow = trend === "up" ? "↗" : trend === "down" ? "↘" : "→";
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className={cn("text-lg leading-none", toneText)}>{arrow}</span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </span>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-foreground">{narrative}</p>
    </>
  );
  const cls =
    "rounded-md border border-border/60 bg-background p-4 transition-all hover:-translate-y-px hover:border-border hover:shadow-sm";
  if (to) {
    return (
      <Link to={to as never} className={cls}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

/**
 * A large, animated live-metric block. Sits above the fold; numbers count up.
 */
export function LiveMetric({
  label,
  value,
  hint,
  tone = "neutral",
  icon,
  loading,
}: {
  label: string;
  value: number | undefined | null;
  hint?: ReactNode;
  tone?: KpiTone;
  icon?: ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="rounded-md border border-border/60 bg-background p-4 transition-all hover:-translate-y-px hover:shadow-sm">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-[11px] font-medium uppercase tracking-wider">{label}</span>
        {icon && <span className={cn("opacity-70", toneCls[tone])}>{icon}</span>}
      </div>
      {loading ? (
        <div className="mt-2 h-8 w-24 animate-pulse rounded bg-muted" />
      ) : (
        <div className={cn("mt-1.5 text-3xl font-semibold tracking-tight tabular-nums", toneCls[tone])}>
          <CountUp value={value ?? 0} />
        </div>
      )}
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

