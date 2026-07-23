import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { PageCanvas, PageHero, Section, Surface, Chip } from "@/components/canvas";

export const Route = createFileRoute("/_authenticated/achievements")({
  head: () => ({ meta: [{ title: "Achievements — Anusandhan" }] }),
  component: Achievements,
});

function Achievements() {
  const { user } = useAuth();

  const { data: achievements = [] } = useQuery({
    queryKey: ["achievements"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("achievements")
        .select("id, name, description, icon, target_value, xp_reward")
        .order("target_value");
      if (error) throw error;
      return data;
    },
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
  });

  const { data: mine = [] } = useQuery({
    queryKey: ["my-achievements", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_achievements")
        .select("achievement_id, progress, completed_at")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });


  const map = new Map(mine.map((m) => [m.achievement_id, m]));
  const completed = mine.filter((m) => m.completed_at).length;

  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Milestones"
          title="Achievements"
          description="Long-term milestones that quietly prove your progress."
          meta={<Chip>{completed} of {achievements.length} unlocked</Chip>}
        />

        <Section className="mt-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {achievements.map((a) => {
              const m = map.get(a.id);
              const done = !!m?.completed_at;
              const pct = Math.min(100, Math.round(((m?.progress ?? 0) / a.target_value) * 100));
              return (
                <Surface key={a.id} tone="tinted" className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="size-12 rounded-2xl bg-canvas-bg/70 grid place-items-center text-2xl">
                      {a.icon || "🏆"}
                    </div>
                    {done && <CheckCircle2 className="size-5 text-canvas-ink/70" />}
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold text-canvas-ink">{a.name}</h3>
                    <p className="text-xs text-canvas-ink/60 mt-1 min-h-[2rem]">{a.description}</p>
                  </div>
                  <div className="h-1 bg-canvas-bg/60 rounded-full overflow-hidden">
                    <div className="h-full bg-canvas-ink/70 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-xs text-canvas-ink/60">
                    <span>{m?.progress ?? 0}/{a.target_value}</span>
                    <span>+{a.xp_reward} XP</span>
                  </div>
                </Surface>
              );
            })}
          </div>
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
