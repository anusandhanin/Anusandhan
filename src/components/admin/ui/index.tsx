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
