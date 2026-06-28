import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame, Timer, Trophy, BookOpenCheck, Sparkles, Zap } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { AppShell } from "@/components/site/app-shell";
import { NovaCompanion } from "@/components/nova/nova-companion";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Anusandhan" }] }),
  component: Dashboard,
});

function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}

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

  const { data: xp } = useQuery({
    queryKey: ["user-xp", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_xp").select("total_xp, level").eq("user_id", user!.id).maybeSingle();
      return data ?? { total_xp: 0, level: 1 };
    },
  });

  const { data: streak } = useQuery({
    queryKey: ["user-streak", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("user_streaks").select("current_streak, longest_streak").eq("user_id", user!.id).maybeSingle();
      return data ?? { current_streak: 0, longest_streak: 0 };
    },
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ["weekly-leaderboard-top5"],
    queryFn: async () => {
      const { data } = await supabase.rpc("weekly_leaderboard");
      return (data ?? []).slice(0, 5);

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

  const level = xp?.level ?? 1;
  const totalXp = xp?.total_xp ?? 0;
  const curLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const inLevel = totalXp - curLevelXp;
  const span = Math.max(1, nextLevelXp - curLevelXp);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));

  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold">Welcome back{user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name.split(" ")[0]}` : ""} 👋</h1>
        <p className="text-muted-foreground mt-1">You're one quiz closer to your goal.</p>
      </header>

      <div className="mb-6">
        <NovaCompanion />
      </div>

      <Link to="/ai/notes" className="mb-6 block group">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-fuchsia-500/10 p-5 flex items-center gap-4 hover:border-brand transition">
          <div className="size-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white grid place-items-center shadow-lg shrink-0">
            <Sparkles className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-bold">AI Notes Generator</h3>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-brand text-brand-foreground">NEW</span>
            </div>
            <p className="text-xs text-muted-foreground truncate">Upload a PDF or type a topic — Raman drafts study-ready notes in 10 formats.</p>
          </div>
          <span className="text-xs font-bold text-brand group-hover:translate-x-1 transition hidden sm:inline">Open →</span>
        </div>
      </Link>

      <Link to="/ai/quiz-studio" className="mb-6 block group">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-r from-sky-500/10 via-blue-500/10 to-violet-500/10 p-5 flex items-center gap-4 hover:border-brand transition">
          <div className="size-12 rounded-2xl bg-gradient-to-br from-blue-500 to-violet-500 text-white grid place-items-center shadow-lg shrink-0">
            <Sparkles className="size-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-bold">AI Quiz Studio</h3>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-brand text-brand-foreground">NEW</span>
            </div>
            <p className="text-xs text-muted-foreground truncate">Build adaptive quizzes from any topic, text, AI Notes, or uploaded files.</p>
          </div>
          <span className="text-xs font-bold text-brand group-hover:translate-x-1 transition hidden sm:inline">Open →</span>
        </div>
      </Link>


      {/* Level + XP progress bar */}
      <div className="mb-6 bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white rounded-3xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-2xl bg-white/20 grid place-items-center backdrop-blur-sm">
              <Zap className="size-7" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest opacity-80 font-bold">Level {level}</div>
              <div className="font-heading text-3xl font-extrabold">{totalXp.toLocaleString()} XP</div>
            </div>
          </div>
          <div className="md:w-1/2">
            <div className="flex justify-between text-xs mb-1.5 opacity-90">
              <span>{inLevel} / {span} to Level {level + 1}</span>
              <span>{pct}%</span>
            </div>
            <div className="h-3 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-white rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Flame} label="Current Streak" value={`${streak?.current_streak ?? 0} day${(streak?.current_streak ?? 0) === 1 ? "" : "s"}`} tone="warning" />
        <StatCard icon={Trophy} label="Longest Streak" value={`${streak?.longest_streak ?? 0}`} tone="brand" />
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

      <div className="bg-card border border-border rounded-3xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-xl font-bold">Weekly leaderboard</h2>
          <Link to="/leaderboard" className="text-brand text-sm font-semibold">View full</Link>
        </div>
        {leaderboard.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-8">No XP earned this week yet. Be the first!</div>
        ) : (
          <ul className="divide-y divide-border">
            {leaderboard.map((row: any, i: number) => (
              <li key={row.user_id} className={`flex items-center justify-between py-3 ${row.user_id === user?.id ? "bg-brand-soft/40 -mx-2 px-2 rounded-xl" : ""}`}>
                <div className="flex items-center gap-3">
                  <div className={`size-8 rounded-full grid place-items-center font-bold text-xs ${i === 0 ? "bg-amber-400 text-amber-950" : i === 1 ? "bg-slate-300 text-slate-800" : i === 2 ? "bg-orange-400 text-orange-950" : "bg-muted"}`}>{i + 1}</div>
                  <div className="font-semibold text-sm">{row.full_name}{row.user_id === user?.id && <span className="ml-2 text-xs text-brand">(you)</span>}</div>
                </div>
                <div className="font-bold text-sm">{row.weekly_xp.toLocaleString()} XP</div>
              </li>
            ))}
          </ul>
        )}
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
