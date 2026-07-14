/**
 * V7 — Learning-themed loading placeholders.
 *
 * Replaces generic gray blocks with silhouettes that echo the
 * artefact being loaded (notebook, ID card, passport, graph). All
 * respect prefers-reduced-motion via the shared shimmer utility.
 */
import { cn } from "@/lib/utils";

type Kind = "notebook" | "id-card" | "passport" | "book-stack" | "graph" | "timeline";

type Props = { kind?: Kind; className?: string; label?: string };

function Shimmer({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-primary/10", className)} />;
}

export function ThemedLoader({ kind = "notebook", className, label }: Props) {
  return (
    <div
      className={cn("motion-fx-fade w-full", className)}
      role="status"
      aria-live="polite"
      aria-label={label ?? "Loading"}
    >
      {kind === "notebook" && (
        <div className="space-y-3 rounded-2xl border border-border/60 bg-card/60 p-5">
          <Shimmer className="h-4 w-1/3" />
          <Shimmer className="h-3 w-full" />
          <Shimmer className="h-3 w-11/12" />
          <Shimmer className="h-3 w-4/5" />
          <div className="h-px bg-border/60" />
          <Shimmer className="h-3 w-9/12" />
          <Shimmer className="h-3 w-2/3" />
        </div>
      )}
      {kind === "id-card" && (
        <div className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card/60 p-4">
          <Shimmer className="h-16 w-16 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Shimmer className="h-4 w-2/3" />
            <Shimmer className="h-3 w-1/3" />
            <Shimmer className="h-3 w-1/2" />
          </div>
        </div>
      )}
      {kind === "passport" && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/60 bg-card/60 p-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Shimmer className="h-3 w-1/2" />
              <Shimmer className="h-5 w-3/4" />
            </div>
          ))}
        </div>
      )}
      {kind === "book-stack" && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Shimmer key={i} className="h-10 w-full" />
          ))}
        </div>
      )}
      {kind === "graph" && (
        <div className="relative h-40 rounded-2xl border border-border/60 bg-card/60 p-4">
          <Shimmer className="absolute left-6 top-6 h-6 w-6 rounded-full" />
          <Shimmer className="absolute right-8 top-10 h-8 w-8 rounded-full" />
          <Shimmer className="absolute bottom-6 left-1/3 h-5 w-5 rounded-full" />
          <Shimmer className="absolute bottom-10 right-1/4 h-7 w-7 rounded-full" />
        </div>
      )}
      {kind === "timeline" && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Shimmer className="h-3 w-3 rounded-full" />
              <Shimmer className="h-3 flex-1" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
