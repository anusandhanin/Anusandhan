import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useStudyJourney } from "@/lib/unified-intelligence";
import type { JourneyStage } from "@/lib/unified-intelligence";
import type { UnifiedMastery } from "@/lib/rc6";

const STAGE_COPY: Record<JourneyStage, { label: string; tone: string; order: number }> = {
  "not-started": { label: "Not started", tone: "bg-muted text-muted-foreground",           order: 0 },
  learning:      { label: "Learning",    tone: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",           order: 1 },
  practicing:    { label: "Practicing",  tone: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200", order: 2 },
  revising:      { label: "Revising",    tone: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",    order: 3 },
  mastered:      { label: "Mastered",    tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200", order: 4 },
};

export function StudyJourney({
  userId, masteries, titles, limit = 12, className,
}: {
  userId: string;
  masteries: UnifiedMastery[];
  titles?: Record<string, string>;
  limit?: number;
  className?: string;
}) {
  const journey = useStudyJourney(userId, masteries, titles);
  const items = journey.nodes.slice(0, limit);
  return (
    <Card className={className}>
      <div className="p-5">
        <div className="flex items-center justify-between">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Study journey</div>
          <div className="text-xs text-muted-foreground">
            {journey.summary.mastered}/{journey.summary.total} mastered ({journey.summary.percent}%)
          </div>
        </div>
        <ul className="mt-3 space-y-2">
          {items.map((n) => (
            <li key={n.conceptId} className="flex items-center gap-3">
              <Badge className={STAGE_COPY[n.stage].tone + " text-[10px]"}>{STAGE_COPY[n.stage].label}</Badge>
              <span className="flex-1 truncate text-sm">{n.title}</span>
              <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{n.mastery}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
