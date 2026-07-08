import { isValidElement, type ComponentType, type ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, RefreshCcw } from "lucide-react";


/**
 * Shared state primitives — every module renders empty / loading / error
 * with the same shape, tokens, and motion behavior. Keeps the platform
 * feeling like it was designed by one team.
 *
 * All animations use `motion-reduce:animate-none` so users with
 * `prefers-reduced-motion: reduce` get static content.
 */

type BaseProps = {
  className?: string;
  compact?: boolean;
};

function frame(compact?: boolean, className = "") {
  return `flex flex-col items-center justify-center text-center gap-3 ${
    compact ? "py-8 px-4" : "py-14 px-6"
  } ${className}`;
}

export function EmptyState({
  icon = Inbox,
  title,
  description,
  action,
  compact,
  className,
}: BaseProps & {
  /**
   * Accepts either a component reference (e.g. `Inbox`) OR a rendered
   * JSX element (e.g. `<Inbox className="size-5" />`). Both patterns
   * exist in the codebase — supporting both prevents "Element type is
   * invalid: got <Foo />" render crashes that bubble up as
   * "This page didn't load".
   */
  icon?: ComponentType<{ className?: string }> | ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  const IconNode = isValidElement(icon)
    ? icon
    : (() => {
        const Icon = icon as ComponentType<{ className?: string }>;
        return <Icon className="size-5" />;
      })();
  return (
    <div role="status" aria-live="polite" className={frame(compact, className)}>
      <div
        aria-hidden
        className="size-12 rounded-2xl bg-muted grid place-items-center text-muted-foreground"
      >
        {IconNode}
      </div>
      <div className="space-y-1 max-w-sm">
        <div className="text-sm font-heading font-bold">{title}</div>
        {description && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}


export function LoadingState({
  label = "Loading…",
  compact,
  className,
}: BaseProps & { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={frame(compact, className)}
    >
      <Loader2
        className="size-6 text-brand animate-spin motion-reduce:animate-none"
        aria-hidden
      />
      <span className="text-xs text-muted-foreground font-semibold">{label}</span>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description = "Please try again in a moment.",
  onRetry,
  compact,
  className,
}: BaseProps & {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className={frame(compact, className)}>
      <div
        aria-hidden
        className="size-12 rounded-2xl bg-destructive/10 grid place-items-center text-destructive"
      >
        <AlertTriangle className="size-5" />
      </div>
      <div className="space-y-1 max-w-sm">
        <div className="text-sm font-heading font-bold">{title}</div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-1.5 h-11 min-w-11 px-4 rounded-full bg-brand text-brand-foreground text-sm font-semibold hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RefreshCcw className="size-3.5" aria-hidden /> Try again
        </button>
      )}
    </div>
  );
}

/**
 * Skeleton row list used as a Suspense/lazy fallback. Row count is
 * bounded so it never over-renders on huge devices.
 */
export function SkeletonList({
  rows = 5,
  className = "",
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading content"
      aria-busy="true"
      className={`space-y-2 ${className}`}
    >
      {Array.from({ length: Math.min(rows, 10) }).map((_, i) => (
        <div
          key={i}
          className="h-14 rounded-2xl bg-muted/60 animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

/**
 * Layout-stable card skeleton. Matches the standard rounded-2xl border card
 * with a title / description / footer skeleton so the shell doesn't jump when
 * data lands. Use as a Suspense fallback for card-based routes.
 */
export function SkeletonCard({
  lines = 3,
  className = "",
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading"
      aria-busy="true"
      className={`rounded-2xl border border-border bg-card p-4 space-y-3 ${className}`}
    >
      <div className="h-4 w-1/3 rounded-md bg-muted/70 animate-pulse motion-reduce:animate-none" />
      {Array.from({ length: Math.max(1, lines) }).map((_, i) => (
        <div
          key={i}
          className="h-3 rounded-md bg-muted/60 animate-pulse motion-reduce:animate-none"
          style={{ width: `${90 - i * 12}%` }}
        />
      ))}
      <div className="pt-2 flex gap-2">
        <div className="h-8 w-20 rounded-full bg-muted/60 animate-pulse motion-reduce:animate-none" />
        <div className="h-8 w-14 rounded-full bg-muted/50 animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/**
 * Grid of card skeletons for dashboard-style pages. Bounded so it never
 * over-renders. Cols default matches the app's standard responsive grid.
 */
export function SkeletonGrid({
  count = 6,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`}
    >
      {Array.from({ length: Math.min(count, 12) }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

