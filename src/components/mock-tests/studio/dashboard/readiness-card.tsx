import { Zap, TrendingUp } from "lucide-react";
import type { MockDashboardMetrics } from "./metrics";

export function ReadinessCard({ metrics }: { metrics: MockDashboardMetrics }) {
  const value = metrics.readiness;
  const r = 46;
  const c = 2 * Math.PI * r;
  const off = c - (value / 100) * c;
  const label =
    value >= 80 ? "Exam-ready" :
    value >= 55 ? "Building momentum" :
    value >= 25 ? "Warming up" : "Just starting";
  const delta = metrics.trendDelta;

  return (
    <div
      className="p-6 rounded-3xl bg-card border border-border flex items-center gap-5"
      role="group"
      aria-label={`Readiness score ${value} out of 100`}
    >
      <div className="relative shrink-0">
        <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r={r} strokeWidth="10" className="fill-none stroke-muted" />
          <circle
            cx="60" cy="60" r={r} strokeWidth="10" strokeLinecap="round"
            className="fill-none stroke-indigo-500 motion-safe:transition-[stroke-dashoffset] motion-safe:duration-700"
            style={{
              strokeDasharray: c,
              strokeDashoffset: off,
              transform: "rotate(-90deg)",
              transformOrigin: "60px 60px",
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-2xl font-semibold tabular-nums">{value}</div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">/ 100</div>
        </div>
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          <Zap className="size-3.5 text-indigo-500" aria-hidden /> Readiness
        </div>
        <div className="font-heading text-lg font-semibold mt-1">{label}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          Est. percentile <span className="font-semibold text-foreground tabular-nums">{metrics.percentileEstimate}</span>
        </div>
        {metrics.totalAttempts >= 2 && (
          <div className={`mt-1 text-xs inline-flex items-center gap-1 ${delta > 0 ? "text-emerald-600" : delta < 0 ? "text-rose-600" : "text-muted-foreground"}`}>
            <TrendingUp className={`size-3 ${delta < 0 ? "rotate-180" : ""}`} aria-hidden />
            {delta > 0 ? "+" : ""}{delta}% vs previous 3
          </div>
        )}
      </div>
    </div>
  );
}
