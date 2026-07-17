/**
 * MissionChecklist — scannable list of today's tasks.
 * Cap at 4 visible items; extras collapse into a "+N more" chip.
 * When today's goal is complete, show a concise success state.
 */
import { useRamanContext } from "@/lib/raman-context";
import { generateTodaysFocus } from "@/lib/raman-dashboard/mission";

const MAX = 4;

export function MissionChecklist() {
  const ctx = useRamanContext();
  const mission = generateTodaysFocus(ctx);

  const target = (ctx.si?.identity?.daily_study_minutes ?? 60) as number;
  const done = ctx.si?.performance?.study_time?.today_minutes ?? 0;
  const complete = done >= target;

  if (complete) {
    return (
      <p className="text-sm text-muted-foreground">
        Today's mission complete — nothing more required.
      </p>
    );
  }

  const tasks = mission.tasks;
  const visible = tasks.slice(0, MAX);
  const extra = tasks.length - visible.length;

  return (
    <ul className="divide-y divide-border/60" aria-label="Today's mission">
      {visible.map((t) => (
        <li key={t.id} className="py-3 first:pt-0 last:pb-0">
          <div className="text-sm font-medium truncate">{t.title}</div>
          <div className="text-xs text-muted-foreground truncate">
            {t.reason ?? "Focus block"} · {t.minutes} min
          </div>
        </li>
      ))}
      {extra > 0 && (
        <li className="pt-3 text-[11px] text-muted-foreground">
          +{extra} more task{extra > 1 ? "s" : ""}
        </li>
      )}
    </ul>
  );
}

