import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame, Timer, Trophy, BookOpenCheck, Sparkles } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { AppShell } from "@/components/site/app-shell";
import { NovaCompanion } from "@/components/nova/nova-companion";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — EduVerse" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = useAuth();

  const { data: attempts = [] } = useQuery({
    queryKey: ["my-attempts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("score, correct_count, total_count, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });

  const totalCorrect = attempts.reduce((a, x) => a + (x.correct_count ?? 0), 0);
  const totalQ = attempts.reduce((a, x) => a + (x.total_count ?? 0), 0);
  const accuracy = totalQ ? Math.round((totalCorrect / totalQ) * 100) : 0;

  const chartData = [...attempts].reverse().map((a, i) => ({
    name: `#${i + 1}`,
    score: Number(a.score) || 0,
  }));

  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold">Welcome back{user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name.split(" ")[0]}` : ""} 👋</h1>
        <p className="text-muted-foreground mt-1">You're one quiz closer to your goal.</p>
      </header>

      <div className="mb-6">
        <NovaCompanion />
      </div>


      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Flame} label="Current Streak" value="12 days" tone="warning" />
        <StatCard icon={Trophy} label="Global Rank" value="#412" tone="brand" />
        <StatCard icon={BookOpenCheck} label="Quizzes Done" value={String(attempts.length)} tone="brand" />
        <StatCard icon={Sparkles} label="Accuracy" value={`${accuracy}%`} tone="success" />
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-xl font-bold">Score trend</h2>
            <Link to="/quizzes" className="text-brand text-sm font-semibold">View all</Link>
          </div>
          <div className="h-64">
            {chartData.length ? (
              <ResponsiveContainer>
                <LineChart data={chartData}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }} />
                  <Line type="monotone" dataKey="score" stroke="var(--brand)" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full grid place-items-center text-sm text-muted-foreground">
                Take your first quiz to see progress here.
              </div>
            )}
          </div>
        </div>
        <div className="bg-brand text-brand-foreground rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="size-12 bg-brand-foreground/15 rounded-xl grid place-items-center mb-4">
              <Timer className="size-5" />
            </div>
            <h3 className="font-heading text-2xl font-bold mb-2">Daily Challenge</h3>
            <p className="opacity-80 text-sm leading-relaxed mb-6">10 questions. Double XP. Resets at midnight.</p>
          </div>
          <Link to="/quizzes" className="block text-center w-full py-3 bg-brand-foreground text-brand font-bold rounded-2xl hover:scale-[1.02] transition">
            Start Challenge
          </Link>
        </div>
      </div>

      <div className="bg-card border border-border rounded-3xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-xl font-bold">Continue exploring</h2>
          <Link to="/categories" className="text-brand text-sm font-semibold">All categories</Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {categories.map((c) => (
            <Link
              key={c.id}
              to="/categories/$slug"
              params={{ slug: c.slug }}
              className="p-4 bg-surface border border-border rounded-2xl text-center hover:border-brand transition"
            >
              <div className="text-2xl mb-1">{c.icon}</div>
              <div className="text-xs font-bold uppercase tracking-wide">{c.name}</div>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

function StatCard({ icon: Icon, label, value, tone }: { icon: any; label: string; value: string; tone: "brand" | "warning" | "success" }) {
  const tones = {
    brand: "bg-brand-soft text-brand",
    warning: "bg-warning/15 text-warning",
    success: "bg-success/15 text-success",
  } as const;
  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
      <div className={`size-12 rounded-xl grid place-items-center ${tones[tone]}`}>
        <Icon className="size-5" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</div>
        <div className="text-xl font-bold">{value}</div>
      </div>
    </div>
  );
}
