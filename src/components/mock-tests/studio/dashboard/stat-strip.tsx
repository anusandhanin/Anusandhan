import { Trophy, Target, Clock, Gauge, Flame, Timer } from "lucide-react";
import { formatHours, type MockDashboardMetrics } from "./metrics";
import { StatTile, type StatTileTone } from "@/components/system";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import { COPY } from "@/lib/microcopy";

type Tile = {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: StatTileTone;
};

export function StatStrip({ metrics }: { metrics: MockDashboardMetrics }) {
  const tiles: Tile[] = [
    {
      icon: <Trophy className="size-4" />,
      label: `Total ${COPY.terms.mock.toLowerCase()}s`,
      value: <AnimatedCounter value={metrics.totalTests} />,
    },
    {
      icon: <Target className="size-4" />,
      label: `Avg ${COPY.terms.accuracy.toLowerCase()}`,
      value: (
        <>
          <AnimatedCounter value={metrics.avgAccuracy} />%
        </>
      ),
      tone: "primary",
    },
    {
      icon: <Gauge className="size-4" />,
      label: `Best ${COPY.terms.percentile.toLowerCase()}`,
      value: <AnimatedCounter value={metrics.bestPercentile} />,
    },
    { icon: <Clock className="size-4" />, label: "Study time", value: formatHours(metrics.studyTimeSec) },
    {
      icon: <Flame className="size-4" />,
      label: COPY.terms.streak,
      value: (
        <>
          <AnimatedCounter value={metrics.streakDays} />d
        </>
      ),
      hint: metrics.streakDays >= 3 ? "Keep it alive" : "Attempt today",
    },
    {
      icon: <Timer className="size-4" />,
      label: "Time / question",
      value: metrics.avgSecPerQuestion ? (
        <>
          <AnimatedCounter value={metrics.avgSecPerQuestion} />s
        </>
      ) : (
        "—"
      ),
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {tiles.map((t) => (
        <StatTile
          key={t.label}
          icon={t.icon}
          label={t.label}
          value={t.value}
          hint={t.hint}
          tone={t.tone ?? "default"}
        />
      ))}
    </div>
  );
}
