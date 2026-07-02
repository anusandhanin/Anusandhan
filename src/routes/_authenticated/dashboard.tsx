import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Trophy, Sparkles, Zap, FileText, Wand2, Layers,
  GraduationCap, CalendarRange, Bot, ChevronRight, Target, Award, Clock, BookOpenCheck,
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

type QuickAction = {
  to: string; label: string; subtitle: string; icon: any; tint: string;
};

const QUICK_ACTIONS: QuickAction[] = [
  { to: "/ai/nova",              label: "AI Tutor",   subtitle: "Ask anything",     icon: Bot,            tint: "from-blue-500 to-indigo-500" },
  { to: "/ai/notes",             label: "Notes",      subtitle: "Generate notes",   icon: FileText,       tint: "from-cyan-500 to-blue-500" },
  { to: "/ai/quiz-studio",       label: "Quiz",       subtitle: "Practice tests",   icon: Wand2,          tint: "from-violet-500 to-fuchsia-500" },
  { to: "/ai/flashcards-studio", label: "Flashcards", subtitle: "Quick revision",   icon: Layers,         tint: "from-pink-500 to-rose-500" },
  { to: "/ai/study-planner",     label: "Planner",    subtitle: "Study goals",      icon: CalendarRange,  tint: "from-emerald-500 to-teal-500" },
  { to: "/ai/mock-tests",        label: "Mock Tests", subtitle: "Exam practice",    icon: GraduationCap,  tint: "from-amber-500 to-orange-500" },
];

const RECOMMENDED = [
  { to: "/ai/doubt-solver",  label: "Doubt Solver", desc: "Stuck on a problem? Get instant help.", icon: Sparkles, tint: "from-sky-500 to-indigo-500" },
  { to: "/ai/mind-maps",     label: "Mind Maps",    desc: "Visualise concepts into a clean map.",  icon: BookOpenCheck, tint: "from-indigo-500 to-blue-500" },
  { to: "/mentor",           label: "Raman Mentor", desc: "Your AI learning intelligence layer.",  icon: Award,    tint: "from-violet-600 to-blue-600" },
];

function greetingFor(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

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

  // Daily goal: 3 quizzes a day (today's count)
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  const todayAttempts = attempts.filter((a) => new Date(a.created_at as string) >= startOfDay).length;
  const dailyGoal = 3;
  const goalPct = Math.min(100, Math.round((todayAttempts / dailyGoal) * 100));

  const last = attempts[0];
  const hasActivity = !!last;

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl lg:max-w-none space-y-5 md:space-y-6 lg:space-y-0 lg:columns-2 lg:gap-5 xl:gap-6 [&>*]:lg:break-inside-avoid [&>*]:lg:mb-5 xl:[&>*]:mb-6">
        {/* Greeting */}
        <header className="px-1">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-bold">{greetingFor()}</p>
          <h1 className="font-heading text-[26px] md:text-3xl lg:text-2xl font-extrabold leading-tight mt-0.5">
            Hi, {firstName} <span className="inline-block">👋</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {hasActivity ? "You're one quiz closer to your goal." : "Let's start your learning journey today."}
          </p>
        </header>

        {/* Streak + Daily Goal pair */}
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl border border-orange-200/50 dark:border-orange-900/40 bg-gradient-to-br from-orange-50 to-rose-50 dark:from-orange-950/40 dark:to-rose-950/40 p-4">
            <div className="flex items-center gap-2.5">
              <div className="size-10 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white grid place-items-center shadow-md">
                <Flame className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="font-heading text-xl font-extrabold leading-none">{currentStreak}</div>
                <div className="text-[11px] text-muted-foreground mt-1 font-semibold uppercase tracking-wider">Day streak</div>
              </div>
            </div>
          </div>
          <div className="rounded-3xl border border-emerald-200/50 dark:border-emerald-900/40 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 p-4">
            <div className="flex items-center gap-2.5">
              <div className="size-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white grid place-items-center shadow-md">
                <Target className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-heading text-xl font-extrabold leading-none">{todayAttempts}/{dailyGoal}</div>
                <div className="text-[11px] text-muted-foreground mt-1 font-semibold uppercase tracking-wider">Daily goal</div>
              </div>
            </div>
            <div className="mt-2.5 h-1.5 bg-emerald-100 dark:bg-emerald-950/60 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-700" style={{ width: `${goalPct}%` }} />
            </div>
          </div>
        </section>

        {/* Continue learning hero */}
        <Link to="/ai/nova" className="block group">
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white p-5 shadow-xl shadow-indigo-500/20">
            <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/15 blur-2xl" />
            <div className="absolute -left-8 -bottom-10 size-40 rounded-full bg-white/10 blur-2xl" />
            <div className="relative">
              <div className="text-[11px] uppercase tracking-widest opacity-90 font-bold">Continue learning</div>
              {hasActivity ? (
                <>
                  <h2 className="font-heading text-2xl font-extrabold mt-1">Chat with Raman</h2>
                  <p className="text-sm opacity-90 mt-1 max-w-sm">
                    Last quiz scored {Math.round(Number(last.score) || 0)}% — Raman has follow-up questions ready for you.
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-[11px] opacity-90">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3" /> ~5 min</span>
                    <span>•</span>
                    <span>{accuracy}% accuracy</span>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-heading text-2xl font-extrabold mt-1">Welcome to Anusandhan</h2>
                  <p className="text-sm opacity-90 mt-1 max-w-sm">
                    Start with Raman, your AI study companion. Ask anything, anytime.
                  </p>
                </>
              )}
              <div className="mt-4 inline-flex items-center gap-2 px-4 h-10 rounded-full bg-white text-indigo-600 font-bold text-sm shadow-md group-active:scale-95 transition">
                {hasActivity ? "Resume" : "Get started"} <ChevronRight className="size-4" />
              </div>
            </div>
          </section>
        </Link>

        {/* Quick AI Tools */}
        <section>
          <SectionTitle title="Quick AI tools" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className="group rounded-3xl border border-border bg-card p-4 active:scale-[0.97] transition-transform duration-150 shadow-sm flex flex-col gap-2 min-h-[112px]"
              >
                <div className={`size-11 rounded-2xl bg-gradient-to-br ${a.tint} text-white grid place-items-center shadow-md`}>
                  <a.icon className="size-[20px]" />
                </div>
                <div className="mt-auto">
                  <div className="text-[14px] font-bold leading-tight">{a.label}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{a.subtitle}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Progress snapshot */}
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

        {/* Recently opened (recent attempts) */}
        {attempts.length > 0 && (
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-heading text-lg font-bold">Recently opened</h2>
              <Link to="/quizzes" className="text-xs font-bold text-brand">All</Link>
            </div>
            <ul className="divide-y divide-border">
              {attempts.slice(0, 4).map((a, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <div className="size-9 rounded-xl bg-muted grid place-items-center shrink-0">
                    <BookOpenCheck className="size-4 text-foreground/70" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">Quiz attempt #{attempts.length - i}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {new Date(a.created_at as string).toLocaleDateString()} · {a.correct_count}/{a.total_count} correct
                    </div>
                  </div>
                  <div className="text-sm font-bold shrink-0">{Math.round(Number(a.score) || 0)}%</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Recommended */}
        <section>
          <SectionTitle title="Recommended for you" />
          <div className="space-y-3">
            {RECOMMENDED.map((r) => (
              <Link
                key={r.to}
                to={r.to}
                className="flex items-center gap-3 rounded-3xl border border-border bg-card p-4 active:scale-[0.99] transition"
              >
                <div className={`size-11 rounded-2xl bg-gradient-to-br ${r.tint} text-white grid place-items-center shadow-md shrink-0`}>
                  <r.icon className="size-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[15px] leading-tight truncate">{r.label}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{r.desc}</div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground shrink-0" />
              </Link>
            ))}
          </div>
        </section>

        {/* Score trend */}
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
