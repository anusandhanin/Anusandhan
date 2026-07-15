/**
 * LearningHeatmap — visual mastery grid.
 * Pure presentational; caller supplies concept records derived from
 * the existing mastery engine (user_concept_mastery). No new calc.
 */
import { cn } from "@/lib/utils";

export type HeatmapState = "fresh" | "learning" | "stable" | "weak" | "critical" | "mastered";

export interface HeatmapConcept {
  id: string;
  label: string;
  state: HeatmapState;
  mastery?: number;
}

const TONE: Record<HeatmapState, string> = {
  fresh:    "bg-muted text-muted-foreground",
  learning: "bg-blue-500/20 text-blue-100 dark:text-blue-100",
  stable:   "bg-teal-500/25",
  weak:     "bg-amber-500/30",
  critical: "bg-red-500/35",
  mastered: "bg-emerald-500/40",
};

const LABEL: Record<HeatmapState, string> = {
  fresh: "Fresh", learning: "Learning", stable: "Stable",
  weak: "Weak", critical: "Critical", mastered: "Mastered",
};

export function stateFromMastery(m: number): HeatmapState {
  if (m >= 0.9) return "mastered";
  if (m >= 0.7) return "stable";
  if (m >= 0.5) return "learning";
  if (m >= 0.3) return "weak";
  if (m > 0)    return "critical";
  return "fresh";
}

export function LearningHeatmap({
  concepts,
  onSelect,
  className,
  title = "Concept mastery",
}: {
  concepts: HeatmapConcept[];
  onSelect?: (c: HeatmapConcept) => void;
  className?: string;
  title?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)} aria-label={title}>
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">{title}</div>
        <div className="flex flex-wrap gap-2 text-[10px] text-muted-foreground">
          {(Object.keys(TONE) as HeatmapState[]).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span className={cn("h-2.5 w-2.5 rounded", TONE[s])} aria-hidden />
              {LABEL[s]}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {concepts.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={onSelect ? () => onSelect(c) : undefined}
            className={cn(
              "aspect-square rounded-md p-1.5 text-[10px] text-left leading-tight transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              TONE[c.state],
              !onSelect && "pointer-events-none",
            )}
            aria-label={`${c.label} — ${LABEL[c.state]}`}
            title={`${c.label} · ${LABEL[c.state]}${c.mastery != null ? ` · ${Math.round(c.mastery * 100)}%` : ""}`}
          >
            <div className="line-clamp-2">{c.label}</div>
          </button>
        ))}
      </div>
    </section>
  );
}
