import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { PageCanvas, PageHero, Section, Surface, EmptyState, Chip } from "@/components/canvas";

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
        .select("id, title, description, challenge_date, target_value, xp_reward")
        .gte("challenge_date", today)
        .order("challenge_date")
        .limit(14);
      if (error) throw error;
      return data;
    },
    staleTime: 15 * 60_000,
    gcTime: 60 * 60_000,
  });

  const { data: progress = [] } = useQuery({
    queryKey: ["my-daily-progress", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_daily_challenges")
        .select("challenge_id, progress, completed_at")
        .eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
    staleTime: 60_000,
  });


  const progressFor = (id: string) => progress.find((p) => p.challenge_id === id);

  return (
    <AppShell>
      <PageCanvas>
        <PageHero
          eyebrow="Every day counts"
          title="Daily challenges"
          description="Small, consistent wins compound. Show up and earn bonus XP."
        />

        <Section className="mt-8">
          {!challenges.length ? (
            <EmptyState
              title="No challenges scheduled"
              description="Check back tomorrow — new challenges arrive each morning."
            />
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {challenges.map((c) => {
                const p = progressFor(c.id);
                const done = !!p?.completed_at;
                const pct = p ? Math.min(100, Math.round((p.progress / c.target_value) * 100)) : 0;
                return (
                  <Surface key={c.id} tone="tinted" className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-canvas-ink/50 uppercase tracking-wider">{c.challenge_date}</div>
                        <h3 className="font-heading text-lg font-semibold mt-1 text-canvas-ink">{c.title}</h3>
                      </div>
                      <Chip>+{c.xp_reward} XP</Chip>
                    </div>
                    {c.description && <p className="text-sm text-canvas-ink/70">{c.description}</p>}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-canvas-bg/60 rounded-full overflow-hidden">
                        <div className="h-full bg-canvas-ink/70 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-xs text-canvas-ink/60">{p?.progress ?? 0}/{c.target_value}</div>
                      {done ? <CheckCircle2 className="size-5 text-canvas-ink/60" /> : <Clock className="size-5 text-canvas-ink/40" />}
                    </div>
                  </Surface>
                );
              })}
            </div>
          )}
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
