/**
 * MissionChecklist — scannable list of today's tasks.
 * Cap at 4 visible items; extras collapse into a "+N more" chip.
 * When today's goal is complete, show a concise success state.
 */
import { Circle, CheckCircle2 } from "lucide-react";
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
      <div className="flex items-center gap-3 py-1">
        <CheckCircle2 className="size-4 text-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">Today's mission complete — nothing more required.</p>
      </div>
    );
  }

  const tasks = mission.tasks;
  const visible = tasks.slice(0, MAX);
  const extra = tasks.length - visible.length;

  return (
    <ul className="divide-y divide-border/60" aria-label="Today's mission">
      {visible.map((t) => {
        const Icon = t.reason?.toLowerCase().includes("overdue") ? CheckCircle2 : Circle;
        return (
          <li key={t.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            <Icon className="mt-0.5 size-4 text-muted-foreground shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{t.title}</div>
              <div className="text-xs text-muted-foreground truncate">
                {t.reason ?? "Focus block"} · {t.minutes} min
              </div>
            </div>
          </li>
        );
      })}
      {extra > 0 && (
        <li className="pt-3">
          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            +{extra} additional task{extra > 1 ? "s" : ""}
          </span>
        </li>
      )}
    </ul>
  );
}
