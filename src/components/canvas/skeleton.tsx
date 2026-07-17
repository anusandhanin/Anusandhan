/**
 * CanvasSkeleton — the one loading surface the whole authenticated app uses.
 * Warm canvas-tinted placeholder that preserves layout stability.
 * No spinners on page bodies.
 */
import type { ReactNode } from "react";

export function CanvasSkeleton({
  className = "",
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`rounded-[24px] bg-canvas-bg-alt/60 animate-pulse motion-reduce:animate-none ${className}`}
    >
      {children ? <span className="sr-only">Loading…</span> : null}
      {children}
    </div>
  );
}

/** Vertical stack of shimmering rows — for lists and feeds. */
export function CanvasSkeletonList({
  rows = 3,
  className = "",
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div className={`space-y-3 ${className}`} role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 rounded-2xl bg-canvas-bg-alt/60 animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

/** Grid of tile placeholders — for card grids. */
export function CanvasSkeletonGrid({
  tiles = 6,
  className = "",
}: {
  tiles?: number;
  className?: string;
}) {
  return (
    <div
      className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${className}`}
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading…</span>
      {Array.from({ length: tiles }).map((_, i) => (
        <div
          key={i}
          className="h-40 rounded-[24px] bg-canvas-bg-alt/60 animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}
