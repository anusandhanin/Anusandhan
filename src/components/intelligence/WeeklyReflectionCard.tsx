import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useWeeklyReflection } from "@/lib/unified-intelligence";
import type { UnifiedTimelineEntry } from "@/lib/unified-intelligence";
import type { UnifiedMastery } from "@/lib/rc6";

export function WeeklyReflectionCard({
  userId, timeline, currentMastery, previousMastery, studyMinutesThisWeek, studyMinutesLastWeek, className,
}: {
  userId: string;
  timeline: UnifiedTimelineEntry[];
  currentMastery: UnifiedMastery[];
  previousMastery?: UnifiedMastery[];
  studyMinutesThisWeek?: number;
  studyMinutesLastWeek?: number;
  className?: string;
}) {
  const r = useWeeklyReflection(userId, {
    timeline, currentMastery, previousMastery, studyMinutesThisWeek, studyMinutesLastWeek,
  });
  return (
    <Card className={className}>
      <div className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Weekly reflection</div>
            <div className="mt-1 text-sm text-muted-foreground">Week of {r.weekOf}</div>
          </div>
          <Badge variant="secondary" className="text-xs capitalize">{r.momentum}</Badge>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <Section title="Learned"  items={r.learned} />
          <Section title="Revised"  items={r.revised} />
          <Section title="Improved" items={r.improved} tone="text-emerald-700 dark:text-emerald-300" />
          <Section title="Forgot"   items={r.forgot} tone="text-amber-700 dark:text-amber-300" />
        </div>

        {r.needsRevisit.length > 0 && (
          <div className="mt-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Needs revisit</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {r.needsRevisit.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
            </div>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>{r.studyMinutes} min this week</span>
          {r.strongestChapter && <span>Strongest: {r.strongestChapter}</span>}
          {r.weakestChapter   && <span>Weakest: {r.weakestChapter}</span>}
        </div>
      </div>
    </Card>
  );
}

function Section({ title, items, tone }: { title: string; items: string[]; tone?: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{title}</div>
      {items.length === 0 ? (
        <div className="mt-1 text-xs text-muted-foreground/70">—</div>
      ) : (
        <ul className={`mt-1 space-y-0.5 ${tone ?? ""}`}>
          {items.slice(0, 4).map((s, i) => <li key={i} className="truncate">{s}</li>)}
        </ul>
      )}
    </div>
  );
}
