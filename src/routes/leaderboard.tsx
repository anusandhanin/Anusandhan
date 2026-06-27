import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Flame } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Weekly Leaderboard — Anusandhan" }, { name: "description", content: "Top learners by XP earned this week on Anusandhan." }] }),
  component: Leaderboard,
});

function Leaderboard() {
  const { data = [] } = useQuery({
    queryKey: ["weekly-leaderboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weekly_leaderboard")
        .select("user_id, full_name, avatar_url, weekly_xp, events")
        .order("weekly_xp", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 py-16">
        <header className="text-center mb-10">
          <div className="size-14 bg-warning/15 text-warning rounded-2xl grid place-items-center mx-auto mb-4">
            <Trophy className="size-7" />
          </div>
          <h1 className="font-heading text-4xl font-bold mb-2">Weekly Leaderboard</h1>
          <p className="text-muted-foreground">Top XP earners over the last 7 days. Resets every week.</p>
        </header>
        <div className="bg-card border border-border rounded-3xl overflow-hidden">
          {data.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm">No XP earned this week. Complete a quiz to claim a spot!</div>
          ) : (
            <ul className="divide-y divide-border">
              {data.map((row: any, i: number) => (
                <li key={row.user_id} className="flex items-center justify-between px-5 py-4">
                  <div className="flex items-center gap-4">
                    <div className={`size-10 rounded-full grid place-items-center font-bold text-sm ${i === 0 ? "bg-amber-400 text-amber-950" : i === 1 ? "bg-slate-300 text-slate-800" : i === 2 ? "bg-orange-400 text-orange-950" : "bg-muted"}`}>{i + 1}</div>
                    <div>
                      <div className="font-semibold">{row.full_name}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1"><Flame className="size-3" /> {row.events} activities</div>
                    </div>
                  </div>
                  <div className="font-bold">{row.weekly_xp.toLocaleString()} XP</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
