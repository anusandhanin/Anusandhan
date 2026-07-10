/**
 * Phase F — Contextual skeletons for reader-adjacent surfaces.
 * Additive. Consumers swap generic spinners for these.
 */
import { Skeleton } from "@/components/ui/skeleton";

export function ReaderBodySkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading note"
      aria-live="polite"
      className="mx-auto w-full max-w-2xl space-y-4 py-10 motion-fx-fade"
    >
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <div className="space-y-2 pt-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full" style={{ opacity: 1 - i * 0.06 }} />
        ))}
      </div>
      <Skeleton className="mt-6 h-40 w-full rounded-[var(--fx-radius-lg)]" />
      <div className="space-y-2 pt-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-full" />
        ))}
      </div>
    </div>
  );
}

export function WorkspacePanelSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading workspace"
      className="w-full space-y-3 p-4 motion-fx-fade"
    >
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="mt-3 h-24 w-full rounded-[var(--fx-radius-md)]" />
    </div>
  );
}

export function InsightCardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Preparing insight"
      className="mx-auto mt-6 max-w-2xl space-y-3 rounded-[var(--fx-radius-lg)] p-4 motion-fx-fade glass-fx"
    >
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-5/6" />
      <div className="flex gap-2 pt-2">
        <Skeleton className="h-8 w-24 rounded-[var(--fx-radius-sm)]" />
        <Skeleton className="h-8 w-24 rounded-[var(--fx-radius-sm)]" />
      </div>
    </div>
  );
}

export function CommandPaletteSkeleton() {
  return (
    <div role="status" aria-label="Loading commands" className="space-y-2 p-3 motion-fx-fade">
      {Array.from({ length: 5 }).map((_, i) => (
        <Skeleton key={i} className="h-8 w-full rounded-[var(--fx-radius-sm)]" />
      ))}
    </div>
  );
}
