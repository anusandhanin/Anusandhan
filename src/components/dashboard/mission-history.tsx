// Mission History — lightweight 7-day strip powered by `daily_missions`.
// Shows completion % per day so the dashboard hints at consistency without
// pretending to be an analytics page.

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import type { MissionTask } from "@/lib/learning-engine";
import { AppCard } from "@/components/app/ui";

type Row = {
  mission_date: string;
  tasks: unknown;
  estimated_minutes: number | null;
  completed_at: string | null;
};

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function last7Days(): string[] {
  const out: string[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push(isoDay(d));
  }
  return out;
}

function pctFor(row: Row | undefined): number {
  if (!row) return 0;
  const tasks = (row.tasks as MissionTask[] | null) ?? [];
  if (!tasks.length) return 0;
  const done = tasks.filter((t) => t.done).length;
  return Math.round((done / tasks.length) * 100);
}

function labelFor(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date();
  const diffDays = Math.round(
    (new Date(isoDay(today)).getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yest";
  return d.toLocaleDateString(undefined, { weekday: "short" });
}

export function MissionHistory() {
  const { user } = useAuth();
  const days = last7Days();

  const { data: rows = [] } = useQuery({
    queryKey: ["mission-history", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const since = days[0];
      const { data } = await supabase
        .from("daily_missions")
        .select("mission_date, tasks, estimated_minutes, completed_at")
        .eq("user_id", user!.id)
        .gte("mission_date", since)
        .order("mission_date", { ascending: true });
      return (data ?? []) as Row[];
    },
  });

  const byDay = new Map(rows.map((r) => [r.mission_date, r]));
  const completedCount = rows.filter((r) => !!r.completed_at).length;

  return (
    <section
      aria-label="Mission history"
      className="rounded-2xl border border-border/60 bg-card p-4 sm:p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden />
          <h3 className="text-sm font-heading font-bold">Mission history</h3>
        </div>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {completedCount}/7 days complete
        </span>
      </div>

      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((d) => {
          const row = byDay.get(d);
          const pct = pctFor(row);
          const done = !!row?.completed_at;
          return (
            <li key={d} className="flex flex-col items-center gap-1.5">
              <div
                className="relative w-full h-14 rounded-lg border border-border/50 bg-muted/40 overflow-hidden"
                title={row ? `${pct}% complete` : "No mission"}
              >
                <div
                  className={
                    "absolute bottom-0 left-0 right-0 motion-safe:transition-all motion-safe:duration-500 " +
                    (done
                      ? "bg-emerald-500/70"
                      : pct > 0
                        ? "bg-foreground/70"
                        : "bg-transparent")
                  }
                  style={{ height: `${Math.max(pct, row ? 6 : 0)}%` }}
                  aria-hidden
                />
                {done && (
                  <CheckCircle2
                    className="absolute inset-0 m-auto size-4 text-emerald-100 mix-blend-luminosity"
                    aria-hidden
                  />
                )}
              </div>
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {labelFor(d)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
