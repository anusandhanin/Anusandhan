/**
 * Loading primitives (RC1).
 *
 * A tiny consistent set — skeleton, inline spinner, progress bar,
 * streaming placeholder, optimistic wrapper — so modules stop rolling
 * their own loading UI. Uses design tokens; respects reduced motion.
 */

import { prefersReducedMotion } from "@/lib/motion/tokens";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

export function Skeleton({ className }: { className?: string }) {
  const reduced = prefersReducedMotion();
  return (
    <div
      aria-hidden
      className={cn(
        "rounded-md bg-muted/60",
        !reduced && "animate-pulse",
        className,
      )}
    />
  );
}

export function InlineSpinner({ label, className }: { label?: string; className?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2 text-muted-foreground", className)}>
      <Loader2 className="size-4 animate-spin" aria-hidden />
      {label ? <span className="text-sm">{label}</span> : <span className="sr-only">Loading</span>}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div className="w-full">
      {label ? <div className="mb-1 text-xs text-muted-foreground">{label}</div> : null}
      <div
        role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
          style={{ width: `${pct}%` }}
        />

      </div>
    </div>
  );
}

export function StreamingPlaceholder({ label = "Thinking…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <span className="relative flex size-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/60" />
        <span className="relative inline-flex size-2 rounded-full bg-primary" />
      </span>
      {label}
    </div>
  );
}

export function Optimistic({
  pending, children, fallback,
}: { pending: boolean; children: ReactNode; fallback?: ReactNode }) {
  if (pending && fallback) return <>{fallback}</>;
  return (
    <div className={cn("transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      {children}
    </div>
  );
}
