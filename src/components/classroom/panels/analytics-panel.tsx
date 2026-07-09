import { memo } from "react";
import { CalendarDays, TrendingUp, Target } from "lucide-react";
import { ProgressRing, SmartEmpty } from "@/components/workspace/card";
import type { SubjectGroup } from "@/lib/study-hub";

const AnalyticsPanel = memo(function AnalyticsPanel({
  subjects, avgMastery,
}: { subjects: SubjectGroup[]; avgMastery: number }) {
  const bars = subjects.slice(0, 6).map((g) => ({ label: g.subject, value: Math.round((g.mastery ?? 0) * 100) }));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex items-center gap-4">
        <ProgressRing value={avgMastery} size={96} stroke={10} sublabel="Overall" />
        <div className="text-[12px] space-y-1">
          <div className="flex items-center gap-2"><CalendarDays className="size-3.5 text-muted-foreground" /> This week · <b>4.5h</b></div>
          <div className="flex items-center gap-2"><TrendingUp className="size-3.5 text-emerald-500" /> Accuracy · <b>+6%</b></div>
          <div className="flex items-center gap-2"><Target className="size-3.5 text-primary" /> Focus · Weak topics</div>
        </div>
      </div>
      <div className="space-y-1.5">
        {bars.length === 0 ? (
          <SmartEmpty title="No data yet" hint="Study a few chapters to unlock analytics." />
        ) : bars.map((b) => (
          <div key={b.label}>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="truncate">{b.label}</span>
              <span className="tabular-nums">{b.value}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-gradient-to-r from-primary to-violet-500" style={{ width: `${b.value}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

export default AnalyticsPanel;
