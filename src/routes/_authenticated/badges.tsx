import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, Zap, TrendingUp, Lock } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/badges")({
  head: () => ({ meta: [{ title: "Badges & XP — Anusandhan" }] }),
  component: BadgesPage,
});

function BadgesPage() {
  const { user } = useAuth();

  const { data: badges = [] } = useQuery({
    queryKey: ["badges"],
    queryFn: async () => {
      const { data, error } = await supabase.from("badges").select("*").order("tier");
      if (error) throw error;
      return data;
    },
  });

  const { data: mine = [] } = useQuery({
    queryKey: ["my-badges", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_badges").select("*").eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  const { data: xp } = useQuery({
    queryKey: ["my-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("*").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ["xp-events", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("xp_events")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const earnedIds = new Set(mine.map((m) => m.badge_id));
  const nextLevelXp = (xp?.level ?? 1) * 1000;
  const pct = Math.min(100, Math.round(((xp?.total_xp ?? 0) % 1000) / 10));

  const tierColors: Record<string, string> = {
    bronze: "from-amber-700 to-amber-500",
    silver: "from-slate-400 to-slate-200",
    gold: "from-yellow-500 to-amber-300",
    platinum: "from-indigo-400 to-purple-300",
  };

  return (
    <AppShell>
      <header className="mb-6 flex items-center gap-3">
        <div className="size-12 rounded-2xl bg-brand-soft text-brand grid place-items-center">
          <Award className="size-6" />
        </div>
        <div>
          <h1 className="font-heading text-3xl font-bold">Badges & XP</h1>
          <p className="text-muted-foreground text-sm">Level up by learning consistently.</p>
        </div>
      </header>

      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2 bg-gradient-to-br from-brand to-brand/70 text-brand-foreground rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs uppercase tracking-widest opacity-70 font-semibold">Level</div>
              <div className="font-heading text-5xl font-bold">{xp?.level ?? 1}</div>
            </div>
            <div className="size-16 rounded-2xl bg-brand-foreground/15 grid place-items-center">
              <Zap className="size-8" />
            </div>
          </div>
          <div className="flex justify-between text-xs mb-2 opacity-80">
            <span>{xp?.total_xp ?? 0} XP</span>
            <span>{nextLevelXp} XP</span>
          </div>
          <div className="h-3 bg-brand-foreground/20 rounded-full overflow-hidden">
            <div className="h-full bg-brand-foreground transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="bg-card border border-border rounded-3xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="size-4 text-brand" />
            <h3 className="font-heading font-bold">Recent XP</h3>
          </div>
          <div className="space-y-2">
            {events.slice(0, 5).map((e) => (
              <div key={e.id} className="flex justify-between text-sm">
                <span className="text-muted-foreground truncate">{e.reason}</span>
                <span className="font-bold text-brand">+{e.amount}</span>
              </div>
            ))}
            {!events.length && <div className="text-xs text-muted-foreground">Complete quizzes to earn XP.</div>}
          </div>
        </div>
      </div>

      <h2 className="font-heading text-xl font-bold mb-3">Badge collection</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {badges.map((b) => {
          const earned = earnedIds.has(b.id);
          return (
            <div key={b.id} className={`bg-card border rounded-3xl p-5 text-center relative overflow-hidden ${earned ? "border-brand/40 shadow-md" : "border-border"}`}>
              {!earned && <div className="absolute inset-0 bg-card/60 backdrop-blur-sm grid place-items-center"><Lock className="size-6 text-muted-foreground" /></div>}
              <div className={`size-20 mx-auto rounded-full bg-gradient-to-br ${tierColors[b.tier] || tierColors.bronze} grid place-items-center text-4xl mb-3 shadow-inner`}>
                {b.icon || "🏅"}
              </div>
              <div className="font-heading font-bold text-sm">{b.name}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">{b.tier}</div>
              <p className="text-xs text-muted-foreground mt-2 min-h-[2rem]">{b.description}</p>
              <div className="text-xs font-bold text-brand mt-2">+{b.xp_reward} XP</div>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
