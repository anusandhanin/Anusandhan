// Premium skeletons for Raman Studio. Shapes intentionally mirror the final
// layouts so hydration lands without a visual jump. All motion is gated by
// `motion-safe:` so reduced-motion users see calm static blocks.

export function SkeletonBar({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`rounded-full bg-muted/60 motion-safe:animate-pulse ${className}`}
    />
  );
}

export function CoachPanelSkeleton() {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/50 p-3.5 space-y-3" aria-hidden>
      <div className="flex items-center gap-2">
        <SkeletonBar className="h-3 w-24" />
        <SkeletonBar className="h-3 w-10 ml-auto" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0,1,2].map((i) => (
          <div key={i} className="rounded-xl bg-muted/40 p-2.5 space-y-1.5">
            <SkeletonBar className="h-2 w-10" />
            <SkeletonBar className="h-4 w-14" />
          </div>
        ))}
      </div>
      <SkeletonBar className="h-2 w-full" />
      <SkeletonBar className="h-2 w-3/4" />
    </div>
  );
}

export function ConversationSkeleton() {
  return (
    <div className="space-y-6" aria-hidden aria-label="Loading conversation">
      {[0,1].map((i) => (
        <div key={i} className="space-y-2">
          <SkeletonBar className="h-3 w-20" />
          <div className="rounded-2xl bg-muted/40 p-4 space-y-2">
            <SkeletonBar className="h-3 w-11/12" />
            <SkeletonBar className="h-3 w-9/12" />
            <SkeletonBar className="h-3 w-7/12" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ArtifactCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/50 p-3 space-y-2" aria-hidden>
      <div className="flex items-center gap-2">
        <div className="size-8 rounded-lg bg-muted/60 motion-safe:animate-pulse" />
        <div className="flex-1 space-y-1.5">
          <SkeletonBar className="h-3 w-3/4" />
          <SkeletonBar className="h-2 w-1/2" />
        </div>
      </div>
    </div>
  );
}

export function SourcePanelSkeleton() {
  return (
    <div className="rounded-2xl border border-border/60 bg-card/50 p-3 space-y-2" aria-hidden>
      <SkeletonBar className="h-3 w-16" />
      {[0,1,2].map((i) => <SkeletonBar key={i} className="h-2.5 w-full" />)}
    </div>
  );
}

export function ThinkingShimmer({ label = "Thinking" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-[13px] text-muted-foreground"
    >
      <span className="relative inline-flex size-2 rounded-full bg-brand">
        <span className="absolute inset-0 rounded-full bg-brand/50 motion-safe:animate-ping" />
      </span>
      <span className="bg-gradient-to-r from-muted-foreground via-foreground to-muted-foreground bg-[length:200%_100%] bg-clip-text text-transparent motion-safe:animate-[shimmer_2.4s_linear_infinite]">
        {label}…
      </span>
    </div>
  );
}
