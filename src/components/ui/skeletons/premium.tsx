/**
 * Phase 4 — Premium skeleton variants.
 *
 * Uniform shimmer skeletons for the most common layouts. All use the
 * `.shimmer-surface` CSS utility (defined in `src/styles.css`) so the
 * animation runs on the GPU and honours `prefers-reduced-motion`.
 */

import { cn } from "@/lib/utils";

type BoxProps = { className?: string; style?: React.CSSProperties };

function Bar({ className, style }: BoxProps) {
  return <div className={cn("shimmer-surface rounded-md", className)} style={style} />;
}

export function SkeletonStat({ className }: BoxProps) {
  return (
    <div className={cn("rounded-2xl border border-border/60 bg-card p-4 space-y-3", className)}>
      <Bar className="h-3 w-16" />
      <Bar className="h-7 w-24" />
      <Bar className="h-2 w-20 opacity-70" />
    </div>
  );
}

export function SkeletonCard({ className }: BoxProps) {
  return (
    <div className={cn("rounded-2xl border border-border/60 bg-card p-5 space-y-3", className)}>
      <div className="flex items-center gap-3">
        <Bar className="size-10 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Bar className="h-3 w-1/2" />
          <Bar className="h-2 w-1/3 opacity-70" />
        </div>
      </div>
      <Bar className="h-2 w-full opacity-70" />
      <Bar className="h-2 w-4/5 opacity-70" />
      <Bar className="h-2 w-3/5 opacity-70" />
    </div>
  );
}

export function SkeletonList({ rows = 4, className }: BoxProps & { rows?: number }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl border border-border/60 bg-card px-3 py-2.5">
          <Bar className="size-8 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Bar className="h-2.5 w-1/2" />
            <Bar className="h-2 w-1/3 opacity-70" />
          </div>
          <Bar className="h-6 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonChart({ className }: BoxProps) {
  return (
    <div className={cn("rounded-2xl border border-border/60 bg-card p-5", className)}>
      <div className="mb-4 flex items-center justify-between">
        <Bar className="h-3 w-32" />
        <Bar className="h-6 w-20 rounded-full" />
      </div>
      <div className="flex h-40 items-end gap-2">
        {[65, 40, 80, 55, 90, 45, 70].map((h, i) => (
          <div key={i} className="flex-1">
            <Bar className="w-full rounded-lg" style={{ height: `${h}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonHero({ className }: BoxProps) {
  return (
    <div className={cn("rounded-3xl border border-border/60 bg-card p-6 sm:p-8", className)}>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-3">
          <Bar className="h-3 w-24" />
          <Bar className="h-8 w-3/4" />
          <Bar className="h-3 w-1/2 opacity-70" />
          <div className="mt-4 flex gap-2">
            <Bar className="h-9 w-32 rounded-xl" />
            <Bar className="h-9 w-24 rounded-xl opacity-70" />
          </div>
        </div>
        <div className="hidden gap-3 md:grid">
          <SkeletonStat className="min-w-[140px] p-3" />
          <SkeletonStat className="min-w-[140px] p-3" />
        </div>
      </div>
    </div>
  );
}
