import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, RefreshCw, Sparkles, ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* ─────────────── Shared workspace state primitives ───────────────
   Consistent skeleton, empty and error UI across every workspace.
   ────────────────────────────────────────────────────────────────── */

export function WorkspaceSkeleton({
  rows = 3, className,
}: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)} aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-3 rounded bg-muted animate-pulse"
          style={{ width: `${90 - i * 12}%` }}
        />
      ))}
    </div>
  );
}

export function WorkspaceEmpty({
  icon: Icon = Sparkles,
  title,
  hint,
  to,
  cta,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  hint?: string;
  to?: string;
  cta?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid place-items-center text-center rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-6 motion-safe-fade",
        className,
      )}
    >
      <div className="grid size-9 place-items-center rounded-full bg-brand-soft text-brand mb-2">
        <Icon className="size-4" aria-hidden />
      </div>
      <div className="text-[13px] font-semibold text-foreground">{title}</div>
      {hint ? <p className="mt-1 text-[11px] text-muted-foreground max-w-sm">{hint}</p> : null}
      {action ? (
        <div className="mt-3">{action}</div>
      ) : to && cta ? (
        <Link
          to={to}
          className="mt-3 inline-flex items-center gap-1 rounded-md bg-brand px-2.5 py-1.5 text-[11px] font-semibold text-brand-foreground shadow-sm hover:opacity-90 transition"
        >
          {cta} <ArrowRight className="size-3" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

export function WorkspaceError({
  title = "Something went wrong",
  message,
  onRetry,
  onReport,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  onReport?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-4 motion-safe-fade",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <div className="grid size-8 place-items-center rounded-full bg-destructive/10 text-destructive shrink-0">
          <AlertTriangle className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-foreground">{title}</div>
          {message ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">{message}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-muted transition focus-ring"
              >
                <RefreshCw className="size-3" aria-hidden /> Retry
              </button>
            ) : null}
            {onReport ? (
              <button
                type="button"
                onClick={onReport}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition focus-ring"
              >
                Report issue
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
