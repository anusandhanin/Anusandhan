/**
 * Inline coach nudge. Renders the top signal, one at a time, with a
 * short cooldown to avoid nagging.
 */
import { useEffect, useMemo, useState } from "react";
import { useSessionOptional } from "@/lib/session/session-context";
import { deriveCoachSignals, type CoachSignal } from "@/lib/session/coach-signals";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";

const COOLDOWN_MS = 45_000;

export function RamanCoachInline({ className }: { className?: string }) {
  const session = useSessionOptional();
  const [dismissedAt, setDismissedAt] = useState(0);

  const signal: CoachSignal | null = useMemo(() => {
    if (!session?.state) return null;
    if (Date.now() - dismissedAt < COOLDOWN_MS) return null;
    return deriveCoachSignals(session.state, session.elapsedMs)[0] ?? null;
  }, [session?.state, session?.elapsedMs, dismissedAt]);

  useEffect(() => { setDismissedAt(0); }, [session?.state?.id]);

  if (!signal) return null;
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border bg-card p-3 text-sm shadow-sm animate-in fade-in slide-in-from-top-1", className)}
         role="status" aria-live="polite">
      <Sparkles className="h-4 w-4 mt-0.5 text-primary shrink-0" aria-hidden />
      <div className="flex-1">
        <div className="font-medium">Raman</div>
        <div className="text-muted-foreground">{signal.message}</div>
      </div>
      <button
        onClick={() => setDismissedAt(Date.now())}
        className="text-xs text-muted-foreground hover:text-foreground"
        aria-label="Dismiss coach hint"
      >
        Dismiss
      </button>
    </div>
  );
}
