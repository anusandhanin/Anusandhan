/**
 * ConfidenceInsights — 2x2 grid of correctness × confidence.
 */
import { analyzeConfidence } from "@/lib/session/confidence-intelligence";
import type { SessionAnswer } from "@/lib/session/types";
import { cn } from "@/lib/utils";

export function ConfidenceInsights({ answers, className }: { answers: SessionAnswer[]; className?: string }) {
  const i = analyzeConfidence(answers);
  if (i.quadrants.total === 0) return null;

  const Cell = ({ label, n, tone }: { label: string; n: number; tone: string }) => (
    <div className={cn("rounded-xl border p-3", tone)}>
      <div className="text-2xl font-semibold tabular-nums">{n}</div>
      <div className="text-xs text-muted-foreground mt-1">{label}</div>
    </div>
  );
  return (
    <section className={cn("rounded-2xl border bg-card p-5", className)}>
      <div className="text-sm font-semibold">Confidence intelligence</div>
      <p className="text-xs text-muted-foreground mt-0.5">{i.headline}</p>
      <div className="grid grid-cols-2 gap-2 mt-4">
        <Cell label="Correct · confident" n={i.quadrants.correctHigh} tone="bg-emerald-500/10 border-emerald-500/20" />
        <Cell label="Correct · unsure (lucky?)" n={i.quadrants.correctLow} tone="bg-blue-500/10 border-blue-500/20" />
        <Cell label="Wrong · confident (illusion)" n={i.quadrants.wrongHigh} tone="bg-red-500/10 border-red-500/20" />
        <Cell label="Wrong · unsure" n={i.quadrants.wrongLow} tone="bg-muted/50" />
      </div>
      <div className="text-xs text-muted-foreground mt-3">
        Calibration score: <span className="font-medium text-foreground">{Math.round(i.confidenceMatch * 100)}%</span>
      </div>
    </section>
  );
}
