import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Trophy, Sparkles, Zap, FileText, Wand2, Layers,
  GraduationCap, CalendarRange, Bot, ChevronRight, Target,
} from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip } from "recharts";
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

const QUICK_ACTIONS = [
  { to: "/ai/nova", label: "AI Tutor", icon: Bot, tint: "from-blue-500 to-indigo-500" },
  { to: "/ai/notes", label: "Notes", icon: FileText, tint: "from-cyan-500 to-blue-500" },
  { to: "/ai/quiz-studio", label: "Quiz", icon: Wand2, tint: "from-violet-500 to-fuchsia-500" },
  { to: "/ai/flashcards-studio", label: "Flashcards", icon: Layers, tint: "from-pink-500 to-rose-500" },
  { to: "/ai/study-planner", label: "Planner", icon: CalendarRange, tint: "from-emerald-500 to-teal-500" },
  { to: "/ai/mock-tests", label: "Mock Tests", icon: GraduationCap, tint: "from-amber-500 to-orange-500" },
] as const;

function Dashboard() {
  const { user } = useAuth();
  const firstName = user?.user_metadata?.full_name
    ? String(user.user_metadata.full_name).split(" ")[0]
    : user?.email?.split("@")[0] || "there";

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

  const totalCorrect = attempts.reduce((a, x) => a + (x.correct_count ?? 0), 0);
  const totalQ = attempts.reduce((a, x) => a + (x.total_count ?? 0), 0);
  const accuracy = totalQ ? Math.round((totalCorrect / totalQ) * 100) : 0;

  const chartData = [...attempts].reverse().map((a, i) => ({ name: `#${i + 1}`, score: Number(a.score) || 0 }));

  const level = xp?.level ?? 1;
  const totalXp = xp?.total_xp ?? 0;
  const curLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const inLevel = totalXp - curLevelXp;
  const span = Math.max(1, nextLevelXp - curLevelXp);
  const pct = Math.min(100, Math.round((inLevel / span) * 100));
  const currentStreak = streak?.current_streak ?? 0;

  return (
    <AppShell>
      <div className="space-y-5 md:space-y-6">
        {/* Greeting */}
        <header className="px-1">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-bold">Welcome back</p>
          <h1 className="font-heading text-[26px] md:text-3xl font-extrabold leading-tight mt-0.5">
            Hi, {firstName} <span className="inline-block">👋</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">You're one quiz closer to your goal.</p>
        </header>

        {/* Streak strip */}
        <section className="rounded-3xl border border-orange-200/50 dark:border-orange-900/40 bg-gradient-to-r from-orange-50 via-amber-50 to-rose-50 dark:from-orange-950/40 dark:via-amber-950/40 dark:to-rose-950/40 p-4 flex items-center gap-4">
          <div className="size-12 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white grid place-items-center shadow-md shrink-0">
            <Flame className="size-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-heading text-xl font-extrabold leading-none">
              {currentStreak} day{currentStreak === 1 ? "" : "s"} streak
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              {currentStreak > 0 ? "Keep the fire alive — practice today!" : "Start a streak by completing a quiz today."}
            </div>
          </div>
          <Link to="/challenges" className="shrink-0 px-3 h-9 rounded-full bg-foreground text-background text-xs font-bold inline-flex items-center gap-1 active:scale-95 transition">
            Challenge
          </Link>
        </section>

        {/* Continue learning hero */}
        <Link to="/ai/nova" className="block group">
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white p-5 shadow-xl shadow-indigo-500/20">
            <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/15 blur-2xl" />
            <div className="absolute -left-8 -bottom-10 size-40 rounded-full bg-white/10 blur-2xl" />
            <div className="relative">
              <div className="text-[11px] uppercase tracking-widest opacity-90 font-bold">Continue learning</div>
              <h2 className="font-heading text-2xl font-extrabold mt-1">Chat with Raman</h2>
              <p className="text-sm opacity-90 mt-1 max-w-sm">Pick up where you left off, or ask anything — Raman remembers your context.</p>
              <div className="mt-4 inline-flex items-center gap-2 px-4 h-10 rounded-full bg-white text-indigo-600 font-bold text-sm shadow-md group-active:scale-95 transition">
                Resume <ChevronRight className="size-4" />
              </div>
            </div>
          </section>
        </Link>

        {/* Quick actions */}
        <section>
          <SectionTitle title="Quick actions" />
          <div className="grid grid-cols-3 gap-3">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className="group rounded-3xl border border-border bg-card p-3 active:scale-[0.97] transition-transform shadow-sm flex flex-col items-center justify-center min-h-[96px] gap-2"
              >
                <div className={`size-11 rounded-2xl bg-gradient-to-br ${a.tint} text-white grid place-items-center shadow-md`}>
                  <a.icon className="size-[20px]" />
                </div>
                <div className="text-[12px] font-semibold text-center leading-tight">{a.label}</div>
              </Link>
            ))}
          </div>
        </section>

        {/* Progress */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-heading text-lg font-bold">Your progress</h2>
            <Link to="/analytics" className="text-xs font-bold text-brand">Details</Link>
          </div>
          <div className="flex items-center gap-4">
            <div className="size-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white grid place-items-center shadow-md shrink-0">
              <Zap className="size-7" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-heading text-2xl font-extrabold leading-none">Lv {level}</div>
                <div className="text-xs text-muted-foreground font-semibold">{totalXp.toLocaleString()} XP</div>
              </div>
              <div className="mt-2 h-2.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">{inLevel}/{span} XP to Level {level + 1}</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-5">
            <MiniStat icon={Trophy} label="Best streak" value={`${streak?.longest_streak ?? 0}`} />
            <MiniStat icon={Target} label="Accuracy" value={`${accuracy}%`} />
            <MiniStat icon={Sparkles} label="Quizzes" value={`${attempts.length}`} />
          </div>
        </section>

        {/* Score trend (compact on mobile) */}
        {chartData.length > 0 && (
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-heading text-lg font-bold">Score trend</h2>
              <Link to="/quizzes" className="text-xs font-bold text-brand">View all</Link>
            </div>
            <div className="h-40">
              <ResponsiveContainer>
                <LineChart data={chartData}>
                  <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="score" stroke="var(--brand)" strokeWidth={3} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Raman companion */}
        <section>
          <SectionTitle title="Today with Raman" />
          <NovaCompanion />
        </section>

        {/* Leaderboard */}
        <section className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-heading text-lg font-bold">Weekly leaderboard</h2>
            <Link to="/leaderboard" className="text-xs font-bold text-brand">Full</Link>
          </div>
          {leaderboard.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-6">No XP earned this week yet. Be the first!</div>
          ) : (
            <ul className="divide-y divide-border">
              {leaderboard.map((row: any, i: number) => (
                <li key={row.user_id} className={`flex items-center justify-between py-2.5 ${row.user_id === user?.id ? "bg-brand-soft/40 -mx-2 px-2 rounded-xl" : ""}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`size-8 rounded-full grid place-items-center font-bold text-xs shrink-0 ${i === 0 ? "bg-amber-400 text-amber-950" : i === 1 ? "bg-slate-300 text-slate-800" : i === 2 ? "bg-orange-400 text-orange-950" : "bg-muted"}`}>{i + 1}</div>
                    <div className="font-semibold text-sm truncate">
                      {row.full_name}
                      {row.user_id === user?.id && <span className="ml-2 text-xs text-brand">(you)</span>}
                    </div>
                  </div>
                  <div className="font-bold text-sm shrink-0">{row.weekly_xp.toLocaleString()} XP</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h2 className="font-heading text-lg font-bold mb-3 px-1">{title}</h2>;
}

function MiniStat({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted/60 p-3 flex flex-col items-center text-center">
      <Icon className="size-4 text-muted-foreground mb-1" />
      <div className="font-heading text-base font-extrabold leading-none">{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1 font-semibold">{label}</div>
    </div>
  );
}
