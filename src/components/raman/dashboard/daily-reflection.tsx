/**
 * DailyReflection — four compact numbers on the warm canvas.
 * No graphs. Self-hides when no study happened today.
 */
import { Caption } from "@/components/canvas";
import { useRamanContext } from "@/lib/raman-context";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Caption className="uppercase tracking-[0.14em] font-semibold">{label}</Caption>
      <div className="mt-1 text-lg font-heading font-bold tabular-nums text-canvas-ink">{value}</div>
    </div>
  );
}

export function DailyReflection() {
  const { si } = useRamanContext();
  const p = si?.performance;
  const minutes = p?.study_time?.today_minutes ?? 0;
  if (!minutes) return null;
  const solved = (p?.pyq?.correct ?? 0) + (p?.pyq?.wrong ?? 0) + (p?.quiz?.correct ?? 0);
  const acc = Math.round(p?.overall_accuracy ?? 0);
  const streak = p?.streak?.current ?? 0;

  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
      <Metric label="Study time" value={`${minutes}m`} />
      <Metric label="Questions" value={String(solved)} />
      <Metric label="Accuracy" value={`${acc}%`} />
      <Metric label="Streak" value={`${streak}d`} />
    </div>
  );
}
