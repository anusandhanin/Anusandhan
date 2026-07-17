/**
 * WeeklyMomentum — quiet 7-day dots on the warm canvas.
 * Not a heatmap, not analytics. Encourages consistency without shouting.
 */
import { useRamanContext } from "@/lib/raman-context";

const LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export function WeeklyMomentum() {
  const { si } = useRamanContext();
  const streak = si?.performance?.streak?.current ?? 0;
  const todayMins = si?.performance?.study_time?.today_minutes ?? 0;

  const today = new Date();

  const days = Array.from({ length: 7 }).map((_, i) => {
    const offset = 6 - i;
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const dow = d.getDay();
    const isToday = offset === 0;
    const activeCap = streak;
    const withinStreak = offset < activeCap + (todayMins > 0 ? 0 : 1) && offset > (todayMins > 0 ? -1 : 0);
    const state: "done" | "today" | "pending" =
      isToday
        ? (todayMins > 0 ? "today" : "pending")
        : withinStreak
          ? "done"
          : "pending";
    return { key: d.toISOString().slice(0, 10), dow, isToday, state };
  });

  return (
    <div
      className="flex items-center justify-between gap-2 py-1"
      aria-label="This week's momentum"
      role="group"
    >
      {days.map((d) => (
        <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`text-[10px] font-semibold uppercase tracking-widest ${d.isToday ? "text-canvas-ink" : "text-transparent"}`}
          >
            {LABELS[d.dow]}
          </span>
          <span
            aria-label={`${LABELS[d.dow]} — ${d.state === "done" ? "studied" : d.state === "today" ? "today, in progress" : "no study"}`}
            className={
              d.state === "done"
                ? "size-2 rounded-full bg-canvas-ink"
                : d.state === "today"
                  ? "size-2.5 rounded-full bg-canvas-ink ring-2 ring-canvas-ink/20"
                  : "size-1.5 rounded-full bg-canvas-hairline"
            }
          />
        </div>
      ))}
    </div>
  );
}
