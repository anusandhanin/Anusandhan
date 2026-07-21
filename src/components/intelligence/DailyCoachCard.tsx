import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDailyCoach } from "@/lib/unified-intelligence";
import type { IntelligenceInputs } from "@/lib/unified-intelligence";
import type { OrchestrationSignals } from "@/lib/rc8";

/**
 * DailyCoachCard — one compact morning briefing. Deterministic;
 * derived from mastery + RC8 ranked actions + streak signals.
 */
export function DailyCoachCard({
  inputs, signals, className,
}: { inputs: IntelligenceInputs; signals: OrchestrationSignals; className?: string }) {
  const coach = useDailyCoach(inputs, signals);
  return (
    <Card className={className}>
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Daily coach</div>
            <div className="mt-1 text-base font-semibold">{coach.greeting}</div>
          </div>
          <Badge variant="secondary" className="text-xs">~{coach.studyEstimateMin} min</Badge>
        </div>

        {coach.priorities.length > 0 && (
          <ol className="mt-4 space-y-2 text-sm">
            {coach.priorities.map((p, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted-foreground">{i + 1}.</span>
                <span>{p}</span>
              </li>
            ))}
          </ol>
        )}

        {coach.schedule.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {coach.schedule.map((s, i) => (
              <div key={i} className="rounded-lg border border-border/50 bg-muted/30 px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {s.href ? <Link to={s.href as never} className="hover:underline">{s.label}</Link> : s.label}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">{s.minutes}m</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {(coach.weakConcepts.length > 0 || coach.upcomingRevisions > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {coach.upcomingRevisions > 0 && (
              <Badge variant="outline">{coach.upcomingRevisions} revisions due</Badge>
            )}
            {coach.weakConcepts.slice(0, 3).map((c) => (
              <Badge key={c.id} variant="outline" className="border-amber-300/60 text-amber-700 dark:text-amber-300">
                Weak · {c.title}
              </Badge>
            ))}
          </div>
        )}

        {coach.celebrations.length > 0 && (
          <div className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            {coach.celebrations.join(" · ")}
          </div>
        )}
      </div>
    </Card>
  );
}
