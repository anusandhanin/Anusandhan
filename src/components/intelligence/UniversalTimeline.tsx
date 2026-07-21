import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { useUnifiedTimeline } from "@/lib/unified-intelligence";
import { groupByDay } from "@/lib/unified-intelligence";
import type { TimelineEntry as RC6TimelineEntry } from "@/lib/rc6";
import type { TimelineEntry as UTLEntry } from "@/lib/learning-timeline";

/**
 * UniversalTimeline — chronological learning history.
 * Read model only; caller supplies entries from either RC6 or UTL.
 */
export function UniversalTimeline({
  userId, entries, limit = 50, className,
}: {
  userId: string;
  entries: Array<RC6TimelineEntry | UTLEntry>;
  limit?: number;
  className?: string;
}) {
  const merged = useUnifiedTimeline(userId, entries, limit);
  const grouped = groupByDay(merged);

  if (merged.length === 0) {
    return (
      <Card className={className}>
        <div className="p-5 text-sm text-muted-foreground">No activity yet — start a study session to build your timeline.</div>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <div className="p-5">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">Learning timeline</div>
        <div className="mt-4 space-y-5">
          {grouped.map((g) => (
            <div key={g.day}>
              <div className="text-xs font-medium text-muted-foreground">{g.day}</div>
              <ul className="mt-2 space-y-1.5">
                {g.entries.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 text-sm">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                    <div className="min-w-0">
                      <div className="truncate">
                        {e.href ? <Link to={e.href as never} className="hover:underline">{e.title}</Link> : e.title}
                      </div>
                      <div className="text-xs text-muted-foreground">{e.kind}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
