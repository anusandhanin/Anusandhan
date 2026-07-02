import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame, Trophy, CheckCircle2, Clock } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/challenges")({
  head: () => ({ meta: [{ title: "Daily Challenges — Anusandhan" }] }),
  component: Challenges,
});

function Challenges() {
  const { user } = useAuth();
  const today = new Date().toISOString().slice(0, 10);

  const { data: challenges = [] } = useQuery({
    queryKey: ["daily-challenges", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_challenges")
        .select("*")
        .gte("challenge_date", today)
        .order("challenge_date")
        .limit(14);
      if (error) throw error;
      return data;
    },
  });

  const { data: progress = [] } = useQuery({
    queryKey: ["my-daily-progress", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_daily_challenges")
        .select("*")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const progressFor = (id: string) => progress.find((p) => p.challenge_id === id);

  return (
    <AppShell>
      <header className="mb-6 flex items-center gap-3">
        <div className="size-12 rounded-2xl bg-warning/15 text-warning grid place-items-center">
          <Flame className="size-6" />
        </div>
        <div>
          <h1 className="font-heading text-3xl font-bold">Daily Challenges</h1>
          <p className="text-muted-foreground text-sm">Show up every day. Earn bonus XP.</p>
        </div>
      </header>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
        {challenges.map((c) => {
          const p = progressFor(c.id);
          const done = !!p?.completed_at;
          const pct = p ? Math.min(100, Math.round((p.progress / c.target_value) * 100)) : 0;
          return (
            <div key={c.id} className={`bg-card border rounded-3xl p-6 ${done ? "border-success/40" : "border-border"}`}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">{c.challenge_date}</div>
                  <h3 className="font-heading text-lg font-bold mt-1">{c.title}</h3>
                </div>
                <div className="flex items-center gap-1 px-2.5 py-1 bg-brand-soft text-brand rounded-full text-xs font-bold">
                  <Trophy className="size-3" /> +{c.xp_reward} XP
                </div>
              </div>
              {c.description && <p className="text-sm text-muted-foreground mb-4">{c.description}</p>}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden">
                  <div className={`h-full transition-all ${done ? "bg-success" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="text-xs font-bold text-muted-foreground">
                  {p?.progress ?? 0}/{c.target_value}
                </div>
                {done ? (
                  <CheckCircle2 className="size-5 text-success" />
                ) : (
                  <Clock className="size-5 text-muted-foreground" />
                )}
              </div>
            </div>
          );
        })}
        {!challenges.length && (
          <div className="md:col-span-2 text-center p-12 border border-dashed border-border rounded-3xl text-muted-foreground">
            No challenges scheduled. Check back soon!
          </div>
        )}
      </div>
    </AppShell>
  );
}
