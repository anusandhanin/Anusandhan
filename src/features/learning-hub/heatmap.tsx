import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Flame } from "lucide-react";

type DayCount = Record<string, number>;

function toISODay(d: Date) {
  return d.toISOString().slice(0, 10);
}

/**
 * GitHub-style contribution heatmap over the last 365 days.
 * Counts are supplied via `days` map keyed by YYYY-MM-DD.
 */
export function LearningCalendar({
  days,
  title = "Learning activity",
}: {
  days: DayCount;
  title?: string;
}) {
  const { weeks, months, total, maxCount } = useMemo(() => {
    const end = new Date();
    end.setHours(0, 0, 0, 0);
    // Snap to end of week (Saturday) so columns align.
    const dow = end.getDay();
    const alignedEnd = new Date(end);
    alignedEnd.setDate(alignedEnd.getDate() + (6 - dow));

    const cols: Array<Array<{ date: string; count: number; inRange: boolean }>> = [];
    const monthLabels: Array<{ col: number; label: string }> = [];
    let total = 0;
    let maxCount = 0;
    const today = toISODay(end);
    const startBoundary = new Date(end);
    startBoundary.setDate(startBoundary.getDate() - 364);

    for (let w = 0; w < 53; w++) {
      const week: Array<{ date: string; count: number; inRange: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(alignedEnd);
        cur.setDate(alignedEnd.getDate() - (52 - w) * 7 - (6 - d));
        const iso = toISODay(cur);
        const inRange = cur >= startBoundary && iso <= today;
        const count = inRange ? days[iso] ?? 0 : 0;
        if (inRange) {
          total += count;
          if (count > maxCount) maxCount = count;
        }
        week.push({ date: iso, count, inRange });
        if (d === 0 && cur.getDate() <= 7) {
          monthLabels.push({
            col: w,
            label: cur.toLocaleString(undefined, { month: "short" }),
          });
        }
      }
      cols.push(week);
    }
    return { weeks: cols, months: monthLabels, total, maxCount };
  }, [days]);

  const bucket = (n: number) => {
    if (n <= 0) return 0;
    const q = maxCount || 1;
    if (n >= q * 0.75) return 4;
    if (n >= q * 0.5) return 3;
    if (n >= q * 0.25) return 2;
    return 1;
  };

  const cellColor = [
    "bg-muted/40",
    "bg-emerald-500/25",
    "bg-emerald-500/50",
    "bg-emerald-500/75",
    "bg-emerald-500",
  ];

  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Flame className="h-4 w-4 text-orange-500" /> {title}
          </CardTitle>
          <div className="text-xs text-muted-foreground tabular-nums">
            {total.toLocaleString()} events · last 365 days
          </div>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="min-w-[720px] select-none">
          {/* Month strip */}
          <div className="relative h-4 mb-1">
            {months.map((m, i) => (
              <div
                key={i}
                className="absolute text-[10px] text-muted-foreground"
                style={{ left: `${m.col * 14}px` }}
              >
                {m.label}
              </div>
            ))}
          </div>
          <div className="flex gap-[2px]">
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[2px]">
                {week.map((d, di) => (
                  <div
                    key={di}
                    title={
                      d.inRange
                        ? `${d.date} — ${d.count} activit${d.count === 1 ? "y" : "ies"}`
                        : ""
                    }
                    className={`h-3 w-3 rounded-[3px] transition-colors ${
                      d.inRange ? cellColor[bucket(d.count)] : "bg-transparent"
                    } ${d.inRange ? "hover:ring-2 hover:ring-primary/40" : ""}`}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-end gap-2 text-[10px] text-muted-foreground">
            <span>Less</span>
            {cellColor.map((c, i) => (
              <span key={i} className={`h-3 w-3 rounded-[3px] ${c}`} />
            ))}
            <span>More</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
