import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useLearningHealth } from "@/lib/unified-intelligence";
import type { IntelligenceInputs, HealthBand } from "@/lib/unified-intelligence";

const BAND_COPY: Record<HealthBand, { label: string; tone: string }> = {
  excellent:    { label: "Excellent",    tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" },
  good:         { label: "Good",         tone: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200" },
  "needs-work": { label: "Needs work",   tone: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" },
  "at-risk":    { label: "At risk",      tone: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" },
};

export function LearningHealthCard({ inputs, className }: { inputs: IntelligenceInputs; className?: string }) {
  const health = useLearningHealth(inputs);
  const band = BAND_COPY[health.band];
  return (
    <Card className={className}>
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Learning health</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums">{health.score}</span>
              <span className="text-sm text-muted-foreground">/ 100</span>
            </div>
          </div>
          <Badge className={band.tone}>{band.label}</Badge>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">{health.headline}</p>

        <div className="mt-4 space-y-1.5">
          {health.components.slice(0, 5).map((c) => (
            <div key={c.key} className="flex items-center gap-3 text-xs">
              <span className="w-28 shrink-0 text-muted-foreground">{c.label}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary/70" style={{ width: `${c.value}%` }} />
              </div>
              <span className="w-8 shrink-0 text-right tabular-nums">{c.value}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
