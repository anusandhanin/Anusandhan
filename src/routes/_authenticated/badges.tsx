import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Lock, Zap } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { PageCanvas, PageHero, Section, Surface, Eyebrow } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/badges")({
  head: () => ({ meta: [{ title: "Badges & XP — Anusandhan" }] }),
  component: BadgesPage,
});

function BadgesPage() {
  const { user } = useAuth();

  const { data: badges = [] } = useQuery({
    queryKey: ["badges"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("badges")
        .select("id, name, description, icon, tier, xp_reward")
        .order("tier");
      if (error) throw error;
      return data;
    },
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
  });

  const { data: mine = [] } = useQuery({
    queryKey: ["my-badges", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_badges")
        .select("badge_id")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });

  const { data: xp } = useQuery({
    queryKey: ["my-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("user_xp")
        .select("total_xp, level")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
    staleTime: 60_000,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["xp-events", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("xp_events")
        .select("id, reason, amount, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });


  const earnedIds = new Set(mine.map((m) => m.badge_id));
  const nextLevelXp = (xp?.level ?? 1) * 1000;
  const pct = Math.min(100, Math.round(((xp?.total_xp ?? 0) % 1000) / 10));

  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Recognition"
          title="Badges & XP"
          description="Level up by learning consistently. Small wins, real progress."
        />

        <Section className="mt-8">
          <div className="grid lg:grid-cols-3 gap-4">
            <Surface tone="tinted" className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Eyebrow>Current level</Eyebrow>
                  <div className="font-heading text-5xl font-bold mt-1 text-canvas-ink">{xp?.level ?? 1}</div>
                </div>
                <div className="size-14 rounded-2xl bg-canvas-bg/60 grid place-items-center">
                  <Zap className="size-7 text-canvas-ink/70" />
                </div>
              </div>
              <div className="flex justify-between text-xs text-canvas-ink/60">
                <span>{xp?.total_xp ?? 0} XP</span>
                <span>{nextLevelXp} XP</span>
              </div>
              <div className="h-2 bg-canvas-bg/60 rounded-full overflow-hidden">
                <div className="h-full bg-canvas-ink/70 transition-all" style={{ width: `${pct}%` }} />
              </div>
            </Surface>
            <Surface tone="tinted" className="space-y-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-canvas-ink/60" />
                <Eyebrow>Recent XP</Eyebrow>
              </div>
              <div className="space-y-2">
                {events.slice(0, 5).map((e) => (
                  <div key={e.id} className="flex justify-between text-sm">
                    <span className="text-canvas-ink/70 truncate">{e.reason}</span>
                    <span className="font-semibold text-canvas-ink">+{e.amount}</span>
                  </div>
                ))}
                {!events.length && <div className="text-xs text-canvas-ink/50">Complete quizzes to earn XP.</div>}
              </div>
            </Surface>
          </div>
        </Section>

        <Section className="mt-10" eyebrow="Badge collection">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {badges.map((b) => {
              const earned = earnedIds.has(b.id);
              return (
                <Surface key={b.id} tone="tinted" className={`text-center relative overflow-hidden ${earned ? "" : "opacity-70"}`}>
                  {!earned && (
                    <div className="absolute inset-0 bg-canvas-bg/40 backdrop-blur-[2px] grid place-items-center rounded-[inherit]">
                      <Lock className="size-5 text-canvas-ink/50" />
                    </div>
                  )}
                  <div className="size-16 mx-auto rounded-full bg-canvas-bg/70 grid place-items-center text-3xl mb-3">
                    {b.icon || "🏅"}
                  </div>
                  <div className="font-heading font-semibold text-sm text-canvas-ink">{b.name}</div>
                  <div className="text-[10px] uppercase tracking-wider text-canvas-ink/50 mt-1">{b.tier}</div>
                  <p className="text-xs text-canvas-ink/60 mt-2 min-h-[2rem]">{b.description}</p>
                  <div className="text-xs font-semibold text-canvas-ink mt-2">+{b.xp_reward} XP</div>
                </Surface>
              );
            })}
          </div>
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
