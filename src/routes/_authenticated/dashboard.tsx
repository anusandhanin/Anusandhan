import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Trophy, Sparkles, Zap, FileText, Wand2, Layers,
  GraduationCap, CalendarRange, Bot, ChevronRight, Target, Award, Clock, BookOpenCheck,
  CheckCircle2, Circle, Rocket, Brain, TrendingUp, Lightbulb,
} from "lucide-react";
import { LineChart, Line, ResponsiveContainer, Tooltip } from "recharts";
import { AppShell } from "@/components/site/app-shell";
import { ContinueLearningCard } from "@/components/site/continue-learning-card";
import { NovaCompanion } from "@/components/nova/nova-companion";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useLearningEngine, getChallengeDestination, type MissionTask } from "@/lib/learning-engine";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Anusandhan" }] }),
  component: Dashboard,
});

function xpForLevel(level: number) {
  return Math.max(0, (level - 1) ** 2 * 100);
}

type QuickAction = { to: string; label: string; subtitle: string; icon: any; tint: string };

const QUICK_ACTIONS: QuickAction[] = [
  { to: "/ai/nova",              label: "AI Tutor",   subtitle: "Ask anything",     icon: Bot,            tint: "from-blue-500 to-indigo-500" },
  { to: "/ai/notes",             label: "Notes",      subtitle: "Generate notes",   icon: FileText,       tint: "from-cyan-500 to-blue-500" },
  { to: "/ai/quiz-studio",       label: "Quiz",       subtitle: "Practice tests",   icon: Wand2,          tint: "from-violet-500 to-fuchsia-500" },
  { to: "/ai/flashcards-studio", label: "Flashcards", subtitle: "Quick revision",   icon: Layers,         tint: "from-pink-500 to-rose-500" },
  { to: "/ai/study-planner",     label: "Planner",    subtitle: "Study goals",      icon: CalendarRange,  tint: "from-emerald-500 to-teal-500" },
  { to: "/ai/mock-tests",        label: "Mock Tests", subtitle: "Exam practice",    icon: GraduationCap,  tint: "from-amber-500 to-orange-500" },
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

  // Learning Engine is the single source of truth for mission + challenges +
  // learner stats + recommendations.
  const { stats, mission, challenges, recommendations } = useLearningEngine();

  const { data: attempts = [] } = useQuery({
    queryKey: ["my-attempts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quiz_attempts")
        .select("id, quiz_id, score, correct_count, total_count, created_at")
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

  const missionTasks = ((mission?.tasks as unknown as MissionTask[]) ?? []);
  const missionProgress = missionTasks.length
    ? Math.round((missionTasks.filter((t) => t.done).length / missionTasks.length) * 100)
    : 0;

  const readiness = Math.round(Number(stats?.exam_readiness ?? 0) * 100);
  const momentum = Math.round(Number(stats?.learning_momentum ?? 0) * 100);
  const consistency = Math.round(Number(stats?.study_consistency ?? 0) * 100);
  const weak = (stats?.weak_topics as string[] | null) ?? [];
  const strong = (stats?.strong_topics as string[] | null) ?? [];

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
            {recommendations?.mentor_advice ?? (hasActivity ? "You're one quiz closer to your goal." : "Let's start your learning journey today.")}
          </p>
        </header>

        <ContinueLearningCard />

        {/* Streak + Daily Goal pair */}
        <section className="grid grid-cols-2 gap-3">
          <Link to="/achievements" aria-label="View streak achievements" className="rounded-3xl border border-orange-200/50 dark:border-orange-900/40 bg-gradient-to-br from-orange-50 to-rose-50 dark:from-orange-950/40 dark:to-rose-950/40 p-4 active:scale-[0.98] transition">
            <div className="flex items-center gap-2.5">
              <div className="size-10 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500 text-white grid place-items-center shadow-md">
                <Flame className="size-5" />
              </div>
              <div className="min-w-0">
                <div className="font-heading text-xl font-extrabold leading-none">{currentStreak}</div>
                <div className="text-[11px] text-muted-foreground mt-1 font-semibold uppercase tracking-wider">Day streak</div>
              </div>
            </div>
          </Link>
          <Link to="/ai/study-planner" aria-label="Open today's mission in planner" className="rounded-3xl border border-emerald-200/50 dark:border-emerald-900/40 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 p-4 active:scale-[0.98] transition">
            <div className="flex items-center gap-2.5">
              <div className="size-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white grid place-items-center shadow-md">
                <Target className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-heading text-xl font-extrabold leading-none">{missionProgress}%</div>
                <div className="text-[11px] text-muted-foreground mt-1 font-semibold uppercase tracking-wider">Today's mission</div>
              </div>
            </div>
            <div className="mt-2.5 h-1.5 bg-emerald-100 dark:bg-emerald-950/60 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-700" style={{ width: `${missionProgress}%` }} />
            </div>
          </Link>
        </section>

        {/* Today's Mission — hero */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white p-5 shadow-xl shadow-indigo-500/20">
          <div className="absolute -right-10 -top-10 size-44 rounded-full bg-white/15 blur-2xl" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-widest opacity-90 font-bold">Today's Mission</div>
              {mission?.difficulty && (
                <span className="text-[10px] uppercase tracking-wider bg-white/20 px-2 py-1 rounded-full font-bold">
                  {mission.difficulty}
                </span>
              )}
            </div>
            <h2 className="font-heading text-2xl font-extrabold mt-1">{mission?.title ?? "Warm up your day"}</h2>
            <p className="text-sm opacity-90 mt-1 max-w-sm">{mission?.summary ?? "Your personalized mission will appear here once you start learning."}</p>
            {missionTasks.length > 0 && (
              <ul className="mt-4 space-y-2">
                {missionTasks.slice(0, 4).map((t) => (
                  <li key={t.id} className="flex items-start gap-2 text-sm">
                    {t.done ? <CheckCircle2 className="size-4 mt-0.5 shrink-0" /> : <Circle className="size-4 mt-0.5 shrink-0 opacity-70" />}
                    <span className={t.done ? "line-through opacity-75" : ""}>
                      {t.label}
                      {t.target > 1 && <span className="opacity-70"> ({t.progress}/{t.target})</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex items-center gap-3 text-[11px] opacity-90">
              {mission?.estimated_minutes && (
                <span className="inline-flex items-center gap-1"><Clock className="size-3" /> ~{mission.estimated_minutes} min</span>
              )}
              <Link to="/ai/nova" className="ml-auto inline-flex items-center gap-2 px-4 h-9 rounded-full bg-white text-indigo-600 font-bold text-sm shadow-md">
                Start now <ChevronRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* AI Daily Challenges — every card deep-links into its action */}
        {challenges.length > 0 && (
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-heading text-lg font-bold flex items-center gap-2"><Rocket className="size-4 text-brand" /> AI Challenges</h2>
              <span className="text-[11px] text-muted-foreground">{challenges.filter((c) => c.completed_at).length}/{challenges.length} done</span>
            </div>
            <ul className="space-y-2.5">
              {challenges.map((c) => {
                const cpct = Math.min(100, Math.round((c.progress / Math.max(1, c.target_value)) * 100));
                const done = !!c.completed_at;
                const dest = getChallengeDestination(c.challenge_type, (recommendations?.recommended_topic ?? null));
                return (
                  <li key={c.id}>
                    <Link
                      to={dest.to}
                      aria-label={`${c.title} — ${done ? "completed" : `${c.progress} of ${c.target_value}`}`}
                      className={`group block rounded-2xl border p-3 transition-all duration-150 active:scale-[0.98] hover:border-brand/40 ${done ? "border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-900/40 animate-scale-in" : "border-border bg-muted/30"}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`size-9 rounded-xl grid place-items-center shrink-0 ${done ? "bg-emerald-500 text-white" : "bg-brand-soft text-brand"}`}>
                          {done ? <CheckCircle2 className="size-4" /> : <Sparkles className="size-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-bold truncate">{c.title}</div>
                          <div className="text-[11px] text-muted-foreground line-clamp-1">{c.description}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] font-bold text-brand">+{c.xp_reward} XP</div>
                          <div className="text-[10px] text-muted-foreground tabular-nums">{c.progress}/{c.target_value}</div>
                        </div>
                        <ChevronRight className="size-4 text-muted-foreground shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all duration-500 ${done ? "bg-emerald-500" : "bg-gradient-to-r from-indigo-500 to-violet-500"}`} style={{ width: `${cpct}%` }} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Raman's Recommendations — impact-ranked, deep-linked, with metadata chips */}
        {recommendations && (() => {
          const items: Array<{ key: string; to: string; icon: any; label: string; sub: string; chips: string[]; rank: number }> = [];
          if (recommendations.recommended_quiz) {
            const q = recommendations.recommended_quiz;
            items.push({
              key: "quiz", to: "/ai/quiz-studio", icon: Wand2,
              label: q.topic ? `Quiz: ${q.topic}` : "Practice quiz",
              sub: `${q.difficulty} difficulty`,
              chips: q.chips, rank: q.rank,
            });
          }
          if (recommendations.recommended_flashcards) {
            const f = recommendations.recommended_flashcards;
            items.push({
              key: "cards", to: "/ai/flashcards-studio", icon: Layers,
              label: f.topic ? `Flashcards: ${f.topic}` : "Flashcard warm-up",
              sub: `${f.count} cards`,
              chips: f.chips, rank: f.rank,
            });
          }
          if (recommendations.recommended_revision?.topic) {
            const r = recommendations.recommended_revision;
            items.push({
              key: "revise", to: "/ai/notes", icon: BookOpenCheck,
              label: `Revise ${r.topic}`,
              sub: r.reason, chips: r.chips, rank: r.rank,
            });
          }
          items.sort((a, b) => b.rank - a.rank);
          return (
            <section className="rounded-3xl border border-border bg-gradient-to-br from-violet-50 to-blue-50 dark:from-violet-950/30 dark:to-blue-950/30 p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="size-9 rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 text-white grid place-items-center shadow-md">
                  <Brain className="size-4" />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold leading-tight">Raman recommends</h2>
                  <p className="text-[11px] text-muted-foreground">Ranked by what will help you most</p>
                </div>
              </div>
              <p className="text-sm mb-3 leading-relaxed">{recommendations.mentor_advice}</p>
              <div className="space-y-2">
                {items.map((it) => (
                  <RecoLink key={it.key} to={it.to} icon={it.icon} label={it.label} sub={it.sub} chips={it.chips} />
                ))}
              </div>
            </section>
          );
        })()}

        {/* Learner insights */}
        {(readiness > 0 || momentum > 0 || weak.length > 0) && (
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-lg font-bold flex items-center gap-2"><TrendingUp className="size-4 text-brand" /> Your learning</h2>
              <Link to="/analytics" className="text-xs font-bold text-brand">Details</Link>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              <InsightStat label="Readiness" value={`${readiness}%`} tint="from-emerald-500 to-teal-500" />
              <InsightStat label="Momentum" value={`${momentum}%`} tint="from-indigo-500 to-violet-500" />
              <InsightStat label="Consistency" value={`${consistency}%`} tint="from-orange-500 to-rose-500" />
            </div>
            {weak.length > 0 && (
              <div className="mb-3">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5">Weak topics</div>
                <div className="flex flex-wrap gap-1.5">
                  {weak.slice(0, 4).map((t) => (
                    <span key={t} className="text-xs bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 px-2.5 py-1 rounded-full font-semibold">{t}</span>
                  ))}
                </div>
              </div>
            )}
            {strong.length > 0 && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5">Strong topics</div>
                <div className="flex flex-wrap gap-1.5">
                  {strong.slice(0, 4).map((t) => (
                    <span key={t} className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-full font-semibold">{t}</span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Quick AI Tools */}
        <section>
          <SectionTitle title="Quick AI tools" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className="group rounded-3xl border border-border bg-card p-4 active:scale-[0.97] hover:border-brand/40 transition-all duration-150 shadow-sm flex flex-col gap-2 min-h-[112px]"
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

        {/* Recently opened */}
        {attempts.length > 0 && (
          <section className="rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-heading text-lg font-bold">Recently opened</h2>
              <Link to="/quizzes" className="text-xs font-bold text-brand">All</Link>
            </div>
            <ul className="divide-y divide-border">
              {attempts.slice(0, 4).map((a, i) => (
                <li key={a.id ?? i}>
                  <Link
                    to={a.quiz_id ? "/quiz/$id" : "/quizzes"}
                    params={a.quiz_id ? { id: String(a.quiz_id) } : undefined as any}
                    className="flex items-center gap-3 py-2.5 hover:bg-muted/50 -mx-2 px-2 rounded-xl transition"
                  >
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
                    <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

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

function InsightStat({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div className="rounded-2xl bg-muted/40 p-3 text-center">
      <div className={`font-heading text-lg font-extrabold leading-none bg-gradient-to-br ${tint} bg-clip-text text-transparent`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1 font-semibold">{label}</div>
    </div>
  );
}

function RecoLink({ to, icon: Icon, label, sub, chips }: { to: string; icon: any; label: string; sub: string; chips?: string[] }) {
  return (
    <Link to={to} className="flex items-start gap-3 rounded-2xl bg-card/80 border border-border/60 p-3 hover:border-brand/40 active:scale-[0.99] transition">
      <div className="size-9 rounded-xl bg-brand-soft text-brand grid place-items-center shrink-0 mt-0.5"><Icon className="size-4" /></div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-bold truncate">{label}</div>
        <div className="text-[11px] text-muted-foreground line-clamp-1">{sub}</div>
        {chips && chips.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {chips.map((c) => (
              <span key={c} className="text-[10px] font-semibold bg-muted/70 text-foreground/80 px-1.5 py-0.5 rounded-md">{c}</span>
            ))}
          </div>
        )}
      </div>
      <ChevronRight className="size-4 text-muted-foreground shrink-0 mt-1" />
    </Link>
  );
}
