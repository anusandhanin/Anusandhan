/**
 * MissionChecklist — clean checklist of today's tasks.
 * No giant cards. Just a scannable list.
 */
import { Circle, CheckCircle2 } from "lucide-react";
import { useRamanContext } from "@/lib/raman-context";
import { generateTodaysFocus } from "@/lib/raman-dashboard/mission";

export function MissionChecklist() {
  const ctx = useRamanContext();
  const mission = generateTodaysFocus(ctx);

  return (
    <ul className="divide-y divide-border/60" aria-label="Today's mission">
      {mission.tasks.map((t) => {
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
    </ul>
  );
}
