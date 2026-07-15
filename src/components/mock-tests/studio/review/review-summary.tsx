import { Sparkles, TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { MockInsight } from "./insight-engine";
import { SectionHeader, StatTile, type StatTileTrend } from "@/components/system";
import { COPY } from "@/lib/microcopy";

const MOMENTUM_ICON = {
  improving: TrendingUp,
  declining: TrendingDown,
  steady: Minus,
} as const;

const MOMENTUM_TREND: Record<keyof typeof MOMENTUM_ICON, StatTileTrend> = {
  improving: "up",
  declining: "down",
  steady: "flat",
};

export function ReviewSummary({ insight, narrative }: { insight: MockInsight; narrative?: string | null }) {
  const { performance } = insight;
  const MomentumIcon = MOMENTUM_ICON[performance.momentum];
  return (
    <section
      aria-labelledby="review-summary-heading"
      className="rounded-3xl border border-border bg-card p-6"
    >
      <SectionHeader
        as="h2"
        id="review-summary-heading"
        title={`${COPY.terms.performance} summary`}
        eyebrow={
          <span className="inline-flex items-center gap-1">
            <Sparkles className="size-3.5 text-primary" aria-hidden />
            {COPY.terms.mock} review
          </span>
        }
        className="mb-4"
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <StatTile label={COPY.terms.readiness} value={`${performance.readiness}%`} />
        <StatTile label={COPY.terms.percentile} value={performance.predictedPercentile} />
        <StatTile label="Consistency" value={performance.consistencyScore} />
        <StatTile
          label="Momentum"
          value={
            <span className="inline-flex items-center gap-1 capitalize">
              <MomentumIcon className="size-4" aria-hidden />
              {performance.momentum}
            </span>
          }
          trend={MOMENTUM_TREND[performance.momentum]}
        />
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">
        {narrative ?? defaultNarrative(insight)}
      </p>
    </section>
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
