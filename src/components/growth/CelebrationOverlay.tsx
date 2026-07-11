/**
 * CelebrationOverlay (P23.1).
 *
 * A queued, accessible celebration surface. Reads pending events from
 * the celebrations server fn on demand, respects prefers-reduced-motion,
 * and dismisses via the markCelebrationSeen server fn.
 *
 * No confetti dependency — uses a subtle animated ring so we don't add
 * a new package. Wire canvas-confetti later if desired.
 */

import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, X } from "lucide-react";
import {
  getPendingCelebrations,
  markCelebrationSeen,
} from "@/lib/celebrations.functions";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return reduced;
}

export function CelebrationOverlay() {
  const pendingFn = useServerFn(getPendingCelebrations);
  const seenFn = useServerFn(markCelebrationSeen);
  const reduced = usePrefersReducedMotion();

  const { data, refetch } = useQuery({
    queryKey: ["celebrations", "pending"],
    queryFn: () => pendingFn(),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const next = useMemo(
    () => (data ?? []).find((e) => !dismissed.has(e.id)) ?? null,
    [data, dismissed],
  );

  if (!next) return null;

  const title = (next.payload.title as string | undefined) ?? "New achievement";
  const message =
    (next.payload.message as string | undefined) ??
    "Something worth celebrating just happened.";

  const dismiss = async () => {
    setDismissed((s) => new Set(s).add(next.id));
    try {
      await seenFn({ data: { id: next.id } });
    } catch {
      // swallow — offline dismissal is fine
    }
    refetch();
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-labelledby="celebration-title"
      className="fixed inset-x-0 bottom-6 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-lg"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary ${
          reduced ? "" : "animate-scale-in"
        }`}
      >
        <Sparkles className="h-5 w-5" aria-hidden />
      </div>
      <div className="flex-1">
        <p id="celebration-title" className="text-sm font-medium text-foreground">
          {title}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss celebration"
        className="rounded-md p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
