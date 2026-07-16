/**
 * Learning Health — central composite metric.
 *
 * Replaces "hours studied" with a 0..100 score built from five sub-scores
 * (consistency, retention, revision, practice, mock). Fully deterministic;
 * see `src/lib/raman-dashboard/health.ts`.
 */
import { useRamanContext } from "@/lib/raman-context";
import { computeLearningHealth } from "@/lib/raman-dashboard/health";
import { Activity } from "lucide-react";

const BAND_LABEL: Record<string, string> = {
  excellent: "Excellent",
  strong: "Strong",
  steady: "Steady",
  attention: "Needs attention",
  "at-risk": "At risk",
};
const BAND_TONE: Record<string, string> = {
  excellent: "text-emerald-600 dark:text-emerald-400",
  strong: "text-emerald-600 dark:text-emerald-400",
  steady: "text-primary",
  attention: "text-amber-600 dark:text-amber-400",
  "at-risk": "text-destructive",
};

export function LearningHealth() {
  const ctx = useRamanContext();
  const h = computeLearningHealth(ctx);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="relative size-20 shrink-0">
          <svg viewBox="0 0 36 36" className="size-20 -rotate-90">
            <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted" />
            <circle
              cx="18" cy="18" r="15.9" fill="none" strokeWidth="3" strokeLinecap="round"
              className={BAND_TONE[h.band]}
              stroke="currentColor"
              strokeDasharray={`${h.overall} 100`}
              pathLength={100}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div className="text-center leading-none">
              <div className="text-xl font-bold">{h.overall}</div>
              <div className="text-[9px] text-muted-foreground">/ 100</div>
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            <Activity className="size-3.5 text-primary" aria-hidden="true" /> Learning health
          </div>
          <div className={`mt-1 text-lg font-heading font-bold ${BAND_TONE[h.band]}`}>{BAND_LABEL[h.band]}</div>
          <p className="text-xs text-muted-foreground max-w-xs">
            A composite of your consistency, retention, revision, practice, and mock performance.
          </p>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-5">
        {h.subs.map((s) => (
          <li key={s.key} className="rounded-lg border border-border/60 p-2">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{s.label}</div>
            <div className="mt-1 text-sm font-bold">{s.value}</div>
            <div className="mt-1 h-1 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary" style={{ width: `${s.value}%` }} />
            </div>
            <div className="mt-1 text-[10px] text-muted-foreground truncate">{s.hint}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
