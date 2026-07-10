import { Sparkles, TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { MockInsight } from "./insight-engine";

const MOMENTUM_ICON = {
  improving: TrendingUp,
  declining: TrendingDown,
  steady: Minus,
} as const;

export function ReviewSummary({ insight, narrative }: { insight: MockInsight; narrative?: string | null }) {
  const { performance } = insight;
  const MomentumIcon = MOMENTUM_ICON[performance.momentum];
  return (
    <section
      aria-labelledby="review-summary-heading"
      className="rounded-3xl border border-border bg-card p-6"
    >
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="size-4 text-indigo-500" aria-hidden />
        <h2 id="review-summary-heading" className="font-heading text-base font-semibold tracking-tight">
          Performance summary
        </h2>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <Stat label="Readiness" value={`${performance.readiness}%`} />
        <Stat label="Percentile" value={`${performance.predictedPercentile}`} />
        <Stat label="Consistency" value={`${performance.consistencyScore}`} />
        <Stat
          label="Momentum"
          value={
            <span className="inline-flex items-center gap-1 capitalize">
              <MomentumIcon className="size-4" aria-hidden />
              {performance.momentum}
            </span>
          }
        />
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">
        {narrative ??
          defaultNarrative(insight)}
      </p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-background/40 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-heading text-lg font-semibold">{value}</div>
    </div>
  );
}

function defaultNarrative(i: MockInsight): string {
  if (!i.hasData) return "Attempt a mock to unlock personalised coaching.";
  const top = i.weaknesses[0];
  const strong = i.strengths[0];
  const parts = [
    `Your readiness sits at ${i.performance.readiness}% with a ${i.performance.momentum} trend.`,
  ];
  if (strong) parts.push(`${strong.key} is your strongest area at ${strong.accuracy}%.`);
  if (top) parts.push(`Focus next on ${top.key} — currently ${top.accuracy}%.`);
  return parts.join(" ");
}
