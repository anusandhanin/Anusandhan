/**
 * DeepFocusStatsCard — surfaces Deep Focus metrics for Analytics and
 * Raman dashboards. Uninterrupted Focus Mode sessions only.
 */
import { Flame, Focus, Trophy, Timer } from "lucide-react";
import { useDeepFocusStats } from "@/hooks/use-deep-focus-stats";
import { formatDuration } from "@/lib/focus-mode/deep-focus-analytics";
import { cn } from "@/lib/utils";

interface Props { className?: string; compact?: boolean; }

export function DeepFocusStatsCard({ className, compact }: Props) {
  const s = useDeepFocusStats();
  const items = [
    { icon: Focus, label: "Today", value: formatDuration(s.today_ms) },
    { icon: Timer, label: "This week", value: formatDuration(s.week_ms) },
    { icon: Trophy, label: "Longest", value: formatDuration(s.longest_ms) },
    { icon: Flame, label: "Streak", value: `${s.streak_days}d` },
  ];
  return (
    <section
      aria-label="Deep Focus"
      className={cn("rounded-2xl border bg-card p-4", className)}
    >
      <header className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Deep Focus</h3>
        <span className="text-xs text-muted-foreground">{s.sessions_count} sessions</span>
      </header>
      <dl className={cn("grid gap-3", compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4")}>
        {items.map(({ icon: Icon, label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <Icon className="h-3 w-3" aria-hidden /> {label}
            </dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums truncate">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[11px] text-muted-foreground">
        Uninterrupted Focus Mode sessions ≥ 5 min.
      </p>
    </section>
  );
}
