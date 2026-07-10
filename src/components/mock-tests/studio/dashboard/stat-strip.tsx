import { Trophy, Target, Clock, Gauge, Flame, Timer } from "lucide-react";
import { formatHours, type MockDashboardMetrics } from "./metrics";

type Tile = { icon: any; label: string; value: string | number; hint?: string; accent?: boolean };

export function StatStrip({ metrics }: { metrics: MockDashboardMetrics }) {
  const tiles: Tile[] = [
    { icon: Trophy, label: "Total mocks", value: metrics.totalTests },
    { icon: Target, label: "Avg accuracy", value: `${metrics.avgAccuracy}%`, accent: true },
    { icon: Gauge, label: "Best percentile", value: metrics.bestPercentile },
    { icon: Clock, label: "Study time", value: formatHours(metrics.studyTimeSec) },
    {
      icon: Flame,
      label: "Streak",
      value: `${metrics.streakDays}d`,
      hint: metrics.streakDays >= 3 ? "Keep it alive" : "Attempt today",
    },
    {
      icon: Timer,
      label: "Time / question",
      value: metrics.avgSecPerQuestion ? `${metrics.avgSecPerQuestion}s` : "—",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {tiles.map((t) => (
        <div
          key={t.label}
          className={`p-4 rounded-2xl border motion-safe:transition-colors ${
            t.accent
              ? "border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/30"
              : "border-border bg-card"
          }`}
        >
          <t.icon
            className={`size-4 ${t.accent ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"}`}
            aria-hidden
          />
          <div className="text-xl sm:text-2xl font-semibold mt-2 tabular-nums tracking-tight">
            {t.value}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{t.label}</div>
          {t.hint && <div className="text-[10px] text-muted-foreground/80 mt-0.5">{t.hint}</div>}
        </div>
      ))}
    </div>
  );
}
