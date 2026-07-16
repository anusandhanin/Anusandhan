/**
 * DailyReflection — five compact numbers. No graphs.
 */
import { useRamanContext } from "@/lib/raman-context";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-lg font-heading font-bold tabular-nums">{value}</div>
    </div>
  );
}

export function DailyReflection() {
  const { si } = useRamanContext();
  const p = si?.performance;
  const minutes = p?.study_time?.today_minutes ?? 0;
  const solved = (p?.pyq?.correct ?? 0) + (p?.pyq?.wrong ?? 0) + (p?.quiz?.correct ?? 0);
  const acc = Math.round(p?.overall_accuracy ?? 0);
  const streak = p?.streak?.current ?? 0;
  const readiness = Math.round(p?.exam_readiness ?? 0);

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
      <Metric label="Study time" value={`${minutes}m`} />
      <Metric label="Questions" value={String(solved)} />
      <Metric label="Accuracy" value={`${acc}%`} />
      <Metric label="Streak" value={`${streak}d`} />
      <Metric label="Readiness" value={`${readiness}%`} />
    </div>
  );
}
