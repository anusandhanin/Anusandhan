/**
 * MissionChecklist — scannable list of today's tasks on the warm canvas.
 * Cap at 4 visible items; extras collapse into "+N more". No borders,
 * whitespace is the separator.
 */
import { Body, Caption } from "@/components/canvas";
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
    return <Body className="text-canvas-ink/70">Today's mission complete — nothing more required.</Body>;
  }

  const tasks = mission.tasks;
  const visible = tasks.slice(0, MAX);
  const extra = tasks.length - visible.length;

  return (
    <ul className="space-y-4" aria-label="Today's mission">
      {visible.map((t) => (
        <li key={t.id}>
          <div className="text-[15px] font-semibold text-canvas-ink truncate">{t.title}</div>
          <Caption className="mt-0.5 block truncate">
            {t.reason ?? "Focus block"} · {t.minutes} min
          </Caption>
        </li>
      ))}
      {extra > 0 && (
        <li>
          <Caption>+{extra} more task{extra > 1 ? "s" : ""}</Caption>
        </li>
      )}
    </ul>
  );
}
