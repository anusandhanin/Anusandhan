import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Medal, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/achievements")({
  head: () => ({ meta: [{ title: "Achievements — Anusandhan" }] }),
  component: Achievements,
});

function Achievements() {
  const { user } = useAuth();

  const { data: achievements = [] } = useQuery({
    queryKey: ["achievements"],
    queryFn: async () => {
      const { data, error } = await supabase.from("achievements").select("*").order("target_value");
      if (error) throw error;
      return data;
    },
  });

  const { data: mine = [] } = useQuery({
    queryKey: ["my-achievements", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_achievements").select("*").eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const map = new Map(mine.map((m) => [m.achievement_id, m]));
  const completed = mine.filter((m) => m.completed_at).length;

  return (
    <AppShell>
      <header className="mb-6 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
            <Medal className="size-6" />
          </div>
          <div>
            <h1 className="font-heading text-3xl font-bold">Achievements</h1>
            <p className="text-muted-foreground text-sm">Long-term milestones that prove your progress.</p>
          </div>
        </div>
        <div className="px-4 py-2 bg-card border border-border rounded-xl">
          <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Unlocked</div>
          <div className="font-heading text-2xl font-bold">{completed} / {achievements.length}</div>
        </div>
      </header>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {achievements.map((a) => {
          const m = map.get(a.id);
          const done = !!m?.completed_at;
          const pct = Math.min(100, Math.round(((m?.progress ?? 0) / a.target_value) * 100));
          return (
            <div key={a.id} className={`bg-card border rounded-3xl p-5 transition ${done ? "border-success/50 shadow-md" : "border-border"}`}>
              <div className="flex items-start justify-between mb-3">
                <div className={`size-12 rounded-2xl grid place-items-center text-2xl ${done ? "bg-success/15" : "bg-surface"}`}>
                  {a.icon || "🏆"}
                </div>
                {done && <CheckCircle2 className="size-5 text-success" />}
              </div>
              <h3 className="font-heading font-bold">{a.name}</h3>
              <p className="text-xs text-muted-foreground mt-1 mb-3 min-h-[2rem]">{a.description}</p>
              <div className="h-1.5 bg-surface rounded-full overflow-hidden mb-2">
                <div className={`h-full transition-all ${done ? "bg-success" : "bg-brand"}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground font-semibold">{m?.progress ?? 0}/{a.target_value}</span>
                <span className="text-brand font-bold">+{a.xp_reward} XP</span>
              </div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
