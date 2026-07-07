// Slice 2.4 — Revision Intelligence: reusable dashboard card.
//
// Reads the server-computed revision plan and renders the "Revision
// Intelligence" surface (due today, overdue, retention, streak, mission).
// Drop it anywhere: Dashboard, Performance page, /planner.

import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlarmClock, Brain, Flame, Sparkles, Timer, TrendingUp } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { getRevisionPlan, type RevisionItem } from "@/lib/revision.functions";

export const REVISION_PLAN_KEY = ["revision-plan"] as const;

export function useRevisionPlan(targetMinutes?: number) {
  const fn = useServerFn(getRevisionPlan);
  return useQuery({
    queryKey: [...REVISION_PLAN_KEY, targetMinutes ?? 45],
    queryFn: () => fn({ data: { target_minutes: targetMinutes } }),
    staleTime: 60_000,
  });
}

export function RevisionIntelligenceCard({ targetMinutes = 45 }: { targetMinutes?: number }) {
  const { data, isLoading } = useRevisionPlan(targetMinutes);

  if (isLoading) return <Skeleton className="h-64" />;
  if (!data) return null;

  const { totals, retention_score, revision_streak, mission } = data;

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" /> Revision Intelligence
            </CardTitle>
            <CardDescription>
              Adaptive spaced repetition tuned to your forgetting curve.
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 text-sm">
            <Flame className="h-4 w-4 text-orange-500" />
            <span className="font-semibold">{revision_streak}</span>
            <span className="text-muted-foreground text-xs">day</span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <Stat icon={<AlarmClock className="h-4 w-4" />} label="Overdue" value={totals.overdue} tone={totals.overdue > 0 ? "warn" : "ok"} />
          <Stat icon={<Timer className="h-4 w-4" />} label="Due today" value={totals.due_today} />
          <Stat icon={<TrendingUp className="h-4 w-4" />} label="Retention" value={`${retention_score}%`} />
          <Stat icon={<Sparkles className="h-4 w-4" />} label="Upcoming" value={totals.upcoming} />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Memory retention</span><span>{retention_score}%</span>
          </div>
          <Progress value={retention_score} className="h-2" />
        </div>

        <div className="rounded-xl border bg-background/50 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium">Today's revision mission</div>
            <div className="text-xs text-muted-foreground">~{mission.total_minutes} min</div>
          </div>
          {mission.items.length === 0 ? (
            <p className="text-xs text-muted-foreground">{mission.caption}</p>
          ) : (
            <div className="space-y-1.5">
              {mission.items.slice(0, 4).map((it) => <MissionRow key={it.concept_id} it={it} />)}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string | number; tone?: "warn" | "ok" }) {
  return (
    <div className={`rounded-lg border p-2 ${tone === "warn" ? "border-orange-500/40 bg-orange-500/5" : "bg-background/50"}`}>
      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">{icon}<span>{label}</span></div>
      <div className="text-lg font-semibold leading-tight mt-0.5">{value}</div>
    </div>
  );
}

function MissionRow({ it }: { it: RevisionItem }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <div className="min-w-0 flex items-center gap-2">
        <Badge variant="outline" className="shrink-0 text-[10px]">R{it.retention}</Badge>
        <div className="truncate">
          <span className="font-medium">{it.title}</span>
          {it.subject ? <span className="text-muted-foreground"> · {it.subject}</span> : null}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-muted-foreground">{it.estimated_minutes}m</span>
        <Button asChild size="sm" variant="ghost" className="h-6 text-[11px] px-2">
          <Link to={it.cta.to}>{it.cta.label}</Link>
        </Button>
      </div>
    </div>
  );
}
