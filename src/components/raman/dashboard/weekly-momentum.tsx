/**
 * WeeklyMomentum — subtle 7-day dots. Not a heatmap, not analytics.
 * Quietly encourages consistency.
 *
 * Deterministic derivation from `streak.current` (no new signals):
 *   · Today  → in-progress if any minutes today, else pending
 *   · Prior days within the current streak → complete
 *   · Older days → pending
 */
import { useRamanContext } from "@/lib/raman-context";

const LABELS = ["S", "M", "T", "W", "T", "F", "S"];

export function WeeklyMomentum() {
  const { si } = useRamanContext();
  const streak = si?.performance?.streak?.current ?? 0;
  const todayMins = si?.performance?.study_time?.today_minutes ?? 0;

  const today = new Date();
  const todayDow = today.getDay();

  // Build last 7 days (Mon..Sun style using locale: keep Sun-Sat for simplicity)
  const days = Array.from({ length: 7 }).map((_, i) => {
    const offset = 6 - i; // 0 = today, 6 = 6 days ago; we want oldest first
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const dow = d.getDay();
    const isToday = offset === 0;
    // Within current streak? (streak counts consecutive active days including today
    // when todayMins > 0, else ending yesterday).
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
      className="flex items-center justify-between gap-2 rounded-2xl border border-border/60 bg-card px-4 py-3 shadow-sm"
      aria-label="This week's momentum"
      role="group"
    >
      {days.map((d) => (
        <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`text-[10px] font-semibold uppercase tracking-widest ${d.isToday ? "text-foreground" : "text-transparent"}`}
          >
            {LABELS[d.dow]}
          </span>
          <span
            aria-label={`${LABELS[d.dow]} — ${d.state === "done" ? "studied" : d.state === "today" ? "today, in progress" : "no study"}`}
            className={
              d.state === "done"
                ? "size-2 rounded-full bg-foreground"
                : d.state === "today"
                  ? "size-2.5 rounded-full bg-foreground ring-2 ring-foreground/20"
                  : "size-1.5 rounded-full bg-muted"
            }
          />
        </div>
      ))}
    </div>
  );
}
