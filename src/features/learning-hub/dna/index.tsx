import { useMemo } from "react";
import { Dna, Clock, TrendingUp, Calendar } from "lucide-react";
import type { LearningHubData } from "@/lib/learning-engine.functions";
import { computeLearningDna } from "./compute";
import { RadialMix, RadialRing } from "./radial-chart";

export function LearningDnaSection({ data }: { data: LearningHubData }) {
  const dna = useMemo(() => computeLearningDna(data), [data]);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Dna className="h-5 w-5 text-primary" /> Learning DNA
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Inferred from every session — no self-assessment required.
        </p>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] gap-6 rounded-3xl border border-border/60 bg-gradient-to-br from-primary/[0.04] via-background to-background p-5 sm:p-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className="relative">
            <RadialMix mix={dna.mix} />
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">You are</div>
              <div className="text-base font-semibold leading-tight max-w-[140px]">
                {dna.archetypeLabel}
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground max-w-[260px]">
            {dna.archetypeReason}
          </p>
          <div className="grid grid-cols-5 gap-1 w-full max-w-xs">
            {dna.mix.map((m) => (
              <div key={m.label} className="flex flex-col items-center gap-1">
                <span className={`h-2 w-full rounded-full ${m.tone}`} />
                <span className="text-[9px] text-muted-foreground truncate w-full text-center">
                  {m.label}
                </span>
                <span className="text-[10px] font-medium tabular-nums">{m.value}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <RadialRing
            value={dna.revisionConsistency}
            label="Revision consistency"
            hint="last 14 days"
            tone="text-emerald-500"
          />
          <RadialRing
            value={dna.peakProductivity}
            label="Peak productivity"
            hint={dna.peakProductivityHint}
            tone="text-primary"
          />
          <MetricTile
            icon={Clock}
            label="Avg session"
            value={`${dna.averageSessionMinutes}m`}
            hint="per active window"
          />
          <MetricTile
            icon={Calendar}
            label="Most active day"
            value={dna.mostActiveDay}
            hint={dna.preferredStudyTime}
          />
        </div>
      </div>
    </section>
  );
}

function MetricTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 p-4 flex flex-col justify-center">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div>}
    </div>
  );
}
