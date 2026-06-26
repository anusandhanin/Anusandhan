import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({ meta: [{ title: "Leaderboard — EduVerse" }, { name: "description", content: "Top learners on EduVerse this week." }] }),
  component: Leaderboard,
});

function Leaderboard() {
  const { data = [] } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("user_id, score")
        .order("score", { ascending: false })
        .limit(50);
      if (error) throw error;
      // aggregate by user
      const agg = new Map<string, number>();
      data.forEach((a) => agg.set(a.user_id, (agg.get(a.user_id) ?? 0) + Number(a.score)));
      return [...agg.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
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
          <h1 className="font-heading text-4xl font-bold mb-2">Leaderboard</h1>
          <p className="text-muted-foreground">Top learners across all quizzes.</p>
        </header>
        <div className="bg-card border border-border rounded-3xl overflow-hidden">
          {data.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground text-sm">No attempts yet. Be the first on the board!</div>
          ) : (
            <ul className="divide-y divide-border">
              {data.map(([userId, score], i) => (
                <li key={userId} className="flex items-center justify-between px-5 py-4">
                  <div className="flex items-center gap-4">
                    <div className={`size-9 rounded-full grid place-items-center font-bold text-sm ${i < 3 ? "bg-brand text-brand-foreground" : "bg-muted"}`}>{i + 1}</div>
                    <span className="font-mono text-xs text-muted-foreground">{userId.slice(0, 8)}…</span>
                  </div>
                  <div className="font-bold">{score.toFixed(0)} pts</div>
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
